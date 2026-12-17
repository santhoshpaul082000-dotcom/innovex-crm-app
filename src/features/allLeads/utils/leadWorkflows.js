import { formatTelecallerDate } from '../../telecaller/utils/telecallerData.js'
import { displayLeadStatus, isNewLeadStatus } from '../../../utils/leadStatus.js'

const LEAD_STATUSES = new Set(['New Lead', 'Follow-up', 'Walked-in', 'Registration', 'Closed'])

/** Return local 24-hour time for an audit timestamp. @param {Date} date @returns {string} */
function formatLocalTime(date) { return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` }

/** Find the next stable local history identifier without reusing existing history IDs. @param {Array} history @returns {string} */
function nextHistoryId(history) {
  let maxId = 0
  for (const entry of history) { const match = /^H-(\d+)$/.exec(entry.historyId || ''); if (match) maxId = Math.max(maxId, Number(match[1])) }
  return `H-${String(maxId + 1).padStart(5, '0')}`
}

/** Create one normalized audit record with actor, values, and local timestamp. @param {object} options @returns {object} */
export function createHistoryEntry({ history, leadId, actionType, previousValue = '', newValue = '', performedByUserId, details = '', now = new Date() }) {
  if (!performedByUserId) throw new Error('A staff user must be recorded for each history entry.')
  const normalizeStatusHistoryValue = actionType === 'lead-created' || actionType === 'status-change' || actionType === 'transfer'
  return { historyId: nextHistoryId(history), leadId, actionType, previousValue: normalizeStatusHistoryValue ? displayLeadStatus(String(previousValue)) : String(previousValue), newValue: normalizeStatusHistoryValue ? displayLeadStatus(String(newValue)) : String(newValue), performedByUserId, date: formatTelecallerDate(now), time: formatLocalTime(now), details }
}

/** Build initial creation, assignment, follow-up, and comment audit entries from cloned mock collections. @param {object} collections @returns {Array<object>} */
export function buildInitialLeadHistory({ leads, assignments, followups, comments }) {
  const history = []
  /** Append a source-derived history event with a stable sequential ID. @param {object} entry @returns {void} */
  function append(entry) { history.push({ historyId: `H-${String(history.length + 1).padStart(5, '0')}`, ...entry }) }
  for (const lead of leads) append({ leadId: lead.leadId, actionType: 'lead-created', previousValue: '', newValue: displayLeadStatus(lead.leadStatus), performedByUserId: lead.assignedSalespersonId, date: lead.createdDate, time: '09:00', details: 'Lead created in the Innovex mock dataset.' })
  for (const item of assignments) append({ leadId: item.leadId, actionType: 'assignment', previousValue: item.assignedFromUserId, newValue: item.assignedToUserId, performedByUserId: item.assignedByUserId, date: item.assignmentDate, time: item.assignmentTime || '09:00', details: item.reason })
  for (const item of followups) append({ leadId: item.leadId, actionType: 'follow-up-scheduled', previousValue: '', newValue: `${item.followUpDate}${item.followUpTime ? ` ${item.followUpTime}` : ''}`, performedByUserId: item.assignedUserId, date: item.followUpDate, time: item.followUpTime || '09:00', details: item.notes || 'Follow-up scheduled.' })
  for (const item of comments) append({ leadId: item.leadId, actionType: 'comment-added', previousValue: '', newValue: item.commentText, performedByUserId: item.userId, date: item.createdDate, time: item.createdTime, details: 'Comment added to lead.' })
  return history
}

/** Validate role/status eligibility and resolve the next handoff for the current assigned staff member. @param {object} options @returns {object|null} */
export function getLeadTransferPlan({ lead, actor, users, transfers = [] }) {
  const owner = findUser(users, lead?.assignedSalespersonId)
  if (!lead || !actor?.active || !owner || !owner.active || owner.userId !== actor.userId) return null
  let destinationRole
  let nextStatus
  if (actor.role === 'Telecaller' && (isNewLeadStatus(lead.leadStatus) || lead.leadStatus === 'Follow-up')) {
    destinationRole = 'Counsellor'
    nextStatus = 'Walked-in'
  } else if (actor.role === 'Counsellor' && lead.leadStatus === 'Walked-in') {
    destinationRole = 'Center Coordinator'
    nextStatus = 'Registration'
  } else return null
  /** Detect a completed handoff to the next role for this lead. @param {object} item @returns {boolean} */
  function isDuplicateHandoff(item) { return item.leadId === lead.leadId && item.destinationRole === destinationRole }
  if (transfers.some(isDuplicateHandoff)) return null
  return { sourceRole: actor.role, destinationRole, previousStatus: lead.leadStatus, nextStatus }
}

/** Validate a recipient and create the lead update plus immutable role-based handoff record. @param {object} options @returns {{lead: object, transfer: object}} */
export function createRoleBasedTransfer({ lead, actor, destinationUser, users, transfers, plan, now = new Date() }) {
  const currentPlan = getLeadTransferPlan({ lead, actor, users, transfers })
  if (!currentPlan || !plan || currentPlan.sourceRole !== plan.sourceRole || currentPlan.destinationRole !== plan.destinationRole || currentPlan.previousStatus !== plan.previousStatus || currentPlan.nextStatus !== plan.nextStatus) throw new Error('This lead is no longer eligible for this transfer.')
  if (destinationUser?.role !== currentPlan.destinationRole || !destinationUser.active || !users.some(matchesDestination)) throw new Error(`Choose an active ${currentPlan.destinationRole}.`)
  /** Confirm selected recipient is a known active staff member. @param {object} user @returns {boolean} */
  function matchesDestination(user) { return user.userId === destinationUser.userId && user.active }
  const transfer = {
    transferId: nextTransferId(transfers), leadId: lead.leadId, sourceUserId: actor.userId, sourceRole: actor.role,
    destinationRole: destinationUser.role, destinationUserId: destinationUser.userId, transferredByUserId: actor.userId,
    previousStatus: lead.leadStatus, newStatus: currentPlan.nextStatus,
    transferDate: formatTelecallerDate(now), transferTime: formatLocalTime(now),
  }
  return { lead: { ...lead, leadStatus: currentPlan.nextStatus, assignedSalespersonId: destinationUser.userId }, transfer }
}

/** Create a stable transfer ID across every in-memory handoff record. @param {Array} transfers @returns {string} */
function nextTransferId(transfers) {
  let maxId = 0
  for (const entry of transfers) { const match = /^TR-(\d+)$/.exec(entry.transferId || ''); if (match) maxId = Math.max(maxId, Number(match[1])) }
  return `TR-${String(maxId + 1).padStart(4, '0')}`
}

/** Create an assignment record after checking actor permission and active eligible staff roles. @param {object} options @returns {object} */
export function createLeadAssignment({ lead, actor, assignee, users, assignments, now = new Date() }) {
  if (actor?.role !== 'Center Coordinator' || !actor.active) throw new Error('Only an active Center Coordinator can assign leads.')
  if (!assignee || !assignee.active || !['Telecaller', 'Counsellor'].includes(assignee.role) || !users.some(matchesAssignee)) throw new Error('Choose an active Telecaller or Counsellor.')
  /** Confirm selected staff is the active record from the user dataset. @param {object} user @returns {boolean} */
  function matchesAssignee(user) { return user.userId === assignee.userId && user.active }
  if (!lead || lead.assignedSalespersonId === assignee.userId) throw new Error('Choose a different salesperson for reassignment.')
  let maxId = 0
  for (const item of assignments) { const match = /^A-LOCAL-(\d+)$/.exec(item.assignmentId || ''); if (match) maxId = Math.max(maxId, Number(match[1])) }
  return { assignmentId: `A-LOCAL-${String(maxId + 1).padStart(4, '0')}`, leadId: lead.leadId, assignedFromUserId: lead.assignedSalespersonId, assignedToUserId: assignee.userId, assignedByUserId: actor.userId, assignmentDate: formatTelecallerDate(now), assignmentTime: formatLocalTime(now), reason: 'Assigned or reassigned from All Leads.' }
}

/** Create assignment-history metadata for a validated transfer to either next-stage role. @param {object} options @returns {object} */
export function createTransferAssignment({ lead, actor, recipient, users, assignments, now = new Date() }) {
  if (!lead || !actor?.active || !recipient?.active || !usersHasRole(recipient, ['Counsellor', 'Center Coordinator']) || !users.some(isKnownRecipient)) throw new Error('A transfer assignment requires an active staff recipient.')
  /** Confirm recipient is present as an active user in the shared mock data. @param {object} user @returns {boolean} */
  function isKnownRecipient(user) { return user.userId === recipient.userId && user.active }
  let maxId = 0
  for (const item of assignments) { const match = /^A-LOCAL-(\d+)$/.exec(item.assignmentId || ''); if (match) maxId = Math.max(maxId, Number(match[1])) }
  return { assignmentId: `A-LOCAL-${String(maxId + 1).padStart(4, '0')}`, leadId: lead.leadId, assignedFromUserId: actor.userId, assignedToUserId: recipient.userId, assignedByUserId: actor.userId, assignmentDate: formatTelecallerDate(now), assignmentTime: formatLocalTime(now), reason: `Transferred to ${recipient.role}.` }
}

/** Reassign unfinished follow-up records when a lead owner changes or a transfer completes. @param {Array} followups @param {string} leadId @param {string} assigneeId @returns {Array} */
export function reassignOpenFollowups(followups, leadId, assigneeId) {
  /** Keep completed and unrelated records unchanged while moving current follow-up ownership. @param {object} followup @returns {object} */
  function reassignFollowup(followup) {
    return followup.leadId === leadId && followup.status !== 'Completed' ? { ...followup, assignedUserId: assigneeId } : followup
  }
  return followups.map(reassignFollowup)
}

/** Enforce lead comment access for coordinators and staff assigned to the selected lead. @param {object} options @returns {boolean} */
export function canCommentOnLead({ actor, lead }) {
  if (!actor?.active || !lead) return false
  return actor.role === 'Center Coordinator' || (['Telecaller', 'Counsellor'].includes(actor.role) && actor.userId === lead.assignedSalespersonId)
}

/** Check whether the role may change a status while keeping registration closure reserved for a later phase. @param {object} options @returns {boolean} */
export function canTransitionLeadStatus({ role, previousStatus, nextStatus }) {
  const normalizedPrevious = displayLeadStatus(previousStatus)
  const normalizedNext = displayLeadStatus(nextStatus)
  if (!LEAD_STATUSES.has(normalizedNext)) return false
  if (normalizedPrevious === normalizedNext) return true
  if (['Walked-in', 'Registration', 'Closed'].includes(nextStatus)) return false
  if (role === 'Center Coordinator') return ['New Lead', 'Follow-up'].includes(normalizedNext)
  if (role === 'Telecaller') return normalizedPrevious === 'New Lead' && normalizedNext === 'Follow-up'
  return false
}

/** Confirm a destination role is one of the controlled transfer targets. @param {object} user @param {Array<string>} roles @returns {boolean} */
function usersHasRole(user, roles) { return roles.includes(user.role) }

/** Resolve a stable staff record from a role action's user ID. @param {Array} users @param {string} userId @returns {object|null} */
function findUser(users, userId) { for (const user of users) if (user.userId === userId) return user; return null }
