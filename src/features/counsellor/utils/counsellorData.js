import { buildLeadRows, formatTelecallerDate, validateLeadDraft } from '../../telecaller/utils/telecallerData.js'

const COUNSELLING_OUTCOMES = ['In progress', 'Needs follow-up', 'Interested', 'Not interested', 'Ready for registration']

/** Join Walked-in leads only to their assigned Counsellor and resolve the responsible staff records. @param {object} options @returns {Array<object>} */
export function buildCounsellorRows({ leads, users, transfers, counsellorId }) {
  const selected = []
  for (const lead of leads) if (lead.leadStatus === 'Walked-in' && lead.assignedSalespersonId === counsellorId) selected.push(lead)
  const rows = buildLeadRows(selected, users)
  for (const row of rows) row.lead.walkedInDate = findWalkInDate(transfers, row.lead.leadId)
  return rows
}

/** Resolve the date of the Telecaller-to-Counsellor handoff for display. @param {Array} transfers @param {string} leadId @returns {string} */
function findWalkInDate(transfers, leadId) {
  let latestDate = ''
  /** Match the first-stage handoff for the requested lead. @param {object} transfer @returns {boolean} */
  function isCounsellorHandoff(transfer) { return transfer.leadId === leadId && transfer.destinationRole === 'Counsellor' }
  for (const transfer of transfers) if (isCounsellorHandoff(transfer) && transfer.transferDate > latestDate) latestDate = transfer.transferDate
  return latestDate
}

/** Validate course, counselling notes/outcome, and optional follow-up schedule. @param {object} draft @param {object} lead @param {Array} leads @returns {{valid: boolean, errors: string[]}} */
export function validateCounsellingDraft(draft, lead, leads) {
  const errors = []
  const base = validateLeadDraft({ fullName: lead.fullName, phone: lead.phone, email: lead.email, priority: lead.priority, followUpDate: draft.followUpDate, followUpTime: draft.followUpTime }, lead, leads)
  errors.push(...base.errors)
  if (!draft.interestedProgram?.trim()) errors.push('Enter the interested course or program.')
  if (draft.interestedProgram?.trim().length > 120) errors.push('Course or program must be 120 characters or fewer.')
  if ((draft.counsellingRemarks || '').length > 2000) errors.push('Counselling remarks must be 2,000 characters or fewer.')
  if ((draft.studentRequirements || '').length > 2000) errors.push('Student requirements must be 2,000 characters or fewer.')
  if (!COUNSELLING_OUTCOMES.includes(draft.counsellingOutcome)) errors.push('Choose a valid counselling outcome.')
  return { valid: errors.length === 0, errors }
}

/** Return the supported counselling outcome options for a controlled form. @returns {Array<string>} */
export function getCounsellingOutcomes() { return [...COUNSELLING_OUTCOMES] }

/** Format a follow-up date/time pair for audit history values. @param {object} lead @returns {string} */
export function formatCounsellingSchedule(lead) { return lead.followUpDate ? `${lead.followUpDate}${lead.followUpTime ? ` ${lead.followUpTime}` : ''}` : '' }

/** Return today's local calendar date for Counsellor session records. @param {Date} date @returns {string} */
export function formatCounsellorDate(date) { return formatTelecallerDate(date) }

/** Synchronize one Counsellor's pending lead reminder without mutating source follow-up records. @param {Array<object>} records @param {object} lead @param {object} user @param {Date} now @returns {Array<object>} */
export function synchronizeCounsellingFollowups(records, lead, user, now = new Date()) {
  if (!lead.followUpDate) return records.filter(keepFollowup)
  const pendingIndex = records.findLastIndex(isPendingLeadFollowup)
  if (pendingIndex < 0) return [...records, makeFollowupRecord()]
  return records.map(updatePendingFollowup)

  /** Keep unrelated reminders and completed history when a schedule is cleared. @param {object} item @returns {boolean} */
  function keepFollowup(item) { return item.leadId !== lead.leadId || item.status === 'Completed' }
  /** Find a pending reminder currently attached to this lead. @param {object} item @returns {boolean} */
  function isPendingLeadFollowup(item) { return item.leadId === lead.leadId && item.status === 'Pending' }
  /** Update the latest pending reminder and complete superseded duplicates. @param {object} item @param {number} index @returns {object} */
  function updatePendingFollowup(item, index) {
    if (!isPendingLeadFollowup(item)) return item
    if (index !== pendingIndex) return { ...item, status: 'Completed', notes: 'Superseded by Counsellor rescheduling.' }
    return { ...item, assignedUserId: user.userId, followUpDate: lead.followUpDate, followUpTime: lead.followUpTime || '', notes: 'Scheduled during counselling.' }
  }
  /** Create a new session-only follow-up ID after the existing highest numeric value. @returns {object} */
  function makeFollowupRecord() {
    let maxId = 0
    for (const item of records) { const match = /^(?:FU-LOCAL-|FU-)(\d+)$/.exec(item.followUpId || ''); if (match) maxId = Math.max(maxId, Number(match[1])) }
    return { followUpId: `FU-LOCAL-${String(maxId + 1).padStart(4, '0')}`, leadId: lead.leadId, assignedUserId: user.userId, followUpDate: lead.followUpDate, followUpTime: lead.followUpTime || '', status: 'Pending', notes: `Scheduled during counselling on ${formatCounsellorDate(now)}.` }
  }
}
