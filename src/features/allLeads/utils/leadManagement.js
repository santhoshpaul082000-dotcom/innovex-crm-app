import { buildLeadRows, formatTelecallerDate } from '../../telecaller/utils/telecallerData.js'
import { displayLeadStatus } from '../../../utils/leadStatus.js'

const ROLE_PERMISSIONS = {
  Telecaller: { editAllFields: false, editSource: false, editAssignment: false, editStatus: false, deleteLead: false, addComment: true, transferLead: true },
  Counsellor: { editAllFields: false, editSource: false, editAssignment: false, editStatus: false, deleteLead: false, addComment: true, transferLead: true },
  'Center Coordinator': { editAllFields: true, editSource: true, editAssignment: true, editStatus: true, deleteLead: true, addComment: true, transferLead: true },
}

/** Resolve edit/delete/comment controls for the active staff role. @param {string} role @returns {object} */
export function getLeadPermissions(role) {
  return { role, ...(ROLE_PERMISSIONS[role] || { editAllFields: false, editSource: false, editAssignment: false, editStatus: false, deleteLead: false, addComment: false, transferLead: false }) }
}

/** Return status values the active role may assign to a lead. @param {string} role @returns {Array<string>} */
export function getAllowedLeadStatuses(role) {
  if (role === 'Center Coordinator') return ['New Lead', 'Follow-up']
  if (role === 'Counsellor') return []
  if (role === 'Telecaller') return ['New Lead', 'Follow-up']
  return []
}

/** Build lead rows with resolved assigned users and fail clearly on broken references. @param {Array} leads @param {Array} users @returns {Array} */
export function buildAllLeadRows(leads, users) {
  return buildLeadRows(leads, users)
}

/** Filter a copied lead collection by global query and selected lead fields. @param {Array} rows @param {object} filters @returns {Array} */
export function filterAllLeadRows(rows, filters = {}) {
  const query = (filters.query || '').trim().toLowerCase()
  const filtered = []
  for (const row of rows) {
    const lead = row.lead
    const searchable = `${lead.leadId} ${lead.fullName} ${lead.phone} ${lead.email || ''}`.toLowerCase()
    if (query && !searchable.includes(query)) continue
    if (filters.status && displayLeadStatus(lead.leadStatus) !== displayLeadStatus(filters.status)) continue
    if (filters.source && lead.leadSource !== filters.source) continue
    if (filters.priority && lead.priority !== filters.priority) continue
    if (filters.assignedUserId && lead.assignedSalespersonId !== filters.assignedUserId) continue
    filtered.push(row)
  }
  return filtered
}

/** Create chronologically sortable audit events from source records and current session activity. @param {object} options @returns {Array<object>} */
export function buildLeadTimeline({ lead, users, comments = [], followups = [], assignments = [], transfers = [], activity = [], historyRecords = null }) {
  const usersById = new Map()
  for (const user of users) usersById.set(user.userId, user)
  if (historyRecords) {
    const historyEntries = []
    for (const record of historyRecords) {
      if (record.leadId !== lead.leadId) continue
      const performer = usersById.get(record.performedByUserId)
      const valueChange = record.previousValue || record.newValue ? ` ${displayLeadStatus(record.previousValue || '—')} → ${displayLeadStatus(record.newValue || '—')}.` : ''
      historyEntries.push({ eventId: record.historyId, historyId: record.historyId, type: record.actionType, title: formatHistoryTitle(record.actionType), details: `${record.details || ''}${valueChange}`.trim(), userName: performer?.fullName || 'Innovex staff', userRole: performer?.role || 'Staff', performedByUserId: record.performedByUserId, previousValue: record.previousValue, newValue: record.newValue, eventDate: record.date, eventTime: record.time })
    }
    return sortTimeline(historyEntries)
  }
  const entries = [{
    eventId: `created-${lead.leadId}`, type: 'created', title: 'Lead created', details: 'Lead added to Innovex CRM.',
    userName: 'Innovex CRM', eventDate: lead.createdDate, eventTime: '09:00',
  }]
  for (const assignment of assignments) {
    if (assignment.leadId !== lead.leadId) continue
    const by = usersById.get(assignment.assignedByUserId)?.fullName || 'Innovex staff'
    const from = usersById.get(assignment.assignedFromUserId)?.fullName || 'Unassigned'
    const to = usersById.get(assignment.assignedToUserId)?.fullName || 'Unassigned'
    entries.push({ eventId: assignment.assignmentId, type: 'assignment', title: 'Lead assigned', details: `${from} → ${to}. ${assignment.reason}`, userName: by, eventDate: assignment.assignmentDate, eventTime: '09:00' })
  }
  for (const comment of comments) {
    if (comment.leadId !== lead.leadId) continue
    entries.push({ eventId: comment.commentId, type: 'comment', title: 'Comment added', details: comment.commentText, userName: usersById.get(comment.userId)?.fullName || 'Innovex staff', eventDate: comment.createdDate, eventTime: comment.createdTime })
  }
  for (const followup of followups) {
    if (followup.leadId !== lead.leadId) continue
    entries.push({ eventId: followup.followUpId, type: 'follow-up', title: 'Follow-up scheduled', details: `${followup.status} · ${followup.followUpDate}${followup.followUpTime ? ` at ${followup.followUpTime}` : ''}`, userName: usersById.get(followup.assignedUserId)?.fullName || 'Innovex staff', eventDate: followup.followUpDate, eventTime: followup.followUpTime || '00:00' })
  }
  for (const transfer of transfers) {
    if (transfer.leadId !== lead.leadId) continue
    entries.push({ eventId: transfer.transferId, type: 'transfer', title: 'Lead transferred', details: `Transferred to ${usersById.get(transfer.destinationUserId)?.fullName || transfer.destinationRole}; status changed to Walked-in.`, userName: usersById.get(transfer.transferredByUserId)?.fullName || 'Innovex staff', eventDate: transfer.transferDate, eventTime: transfer.transferTime })
  }
  for (const event of activity) if (event.leadId === lead.leadId) entries.push(event)
  /** Compare timeline entries by local date and time, then stabilize equal timestamps by ID. @param {object} first @param {object} second @returns {number} */
  function compareEvents(first, second) {
    return `${first.eventDate} ${first.eventTime} ${first.eventId}`.localeCompare(`${second.eventDate} ${second.eventTime} ${second.eventId}`)
  }
  return sortTimeline(entries)

  /** Convert an audit action code into a readable activity heading. @param {string} type @returns {string} */
  function formatHistoryTitle(type) {
    /** Capitalize one word's first letter for the activity heading. @param {string} letter @returns {string} */
    function capitalizeFirst(letter) { return letter.toUpperCase() }
    return String(type).replaceAll('-', ' ').replace(/\b\w/g, capitalizeFirst)
  }
  /** Sort the timeline newest-first by local date/time while preserving its original records. @param {Array} items @returns {Array} */
  function sortTimeline(items) { return [...items].sort(compareEvents).reverse() }
}

/** Generate a local audit record for an update using the current actor and clock. @param {object} options @returns {object} */
export function createLeadActivity({ leadId, title, details, user, now = new Date() }) {
  return {
    eventId: `EV-${leadId}-${now.getTime()}`, leadId, type: 'update', title, details,
    userName: user.fullName, eventDate: formatTelecallerDate(now),
    eventTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
  }
}

/** Validate a comment and create a normalized comment record for the selected lead. @param {object} options @returns {{valid: boolean, error: string, comment: object|null}} */
export function createLeadComment({ leadId, text, user, comments, now = new Date() }) {
  const commentText = String(text || '').trim()
  if (!commentText) return { valid: false, error: 'Write a comment before adding it.', comment: null }
  if (commentText.length > 1000) return { valid: false, error: 'Comments must be 1,000 characters or fewer.', comment: null }
  let maxId = 0
  for (const item of comments) { const match = /^C-LOCAL-(\d+)$/.exec(item.commentId); if (match) maxId = Math.max(maxId, Number(match[1])) }
  const commentId = `C-LOCAL-${String(maxId + 1).padStart(4, '0')}`
  return {
    valid: true, error: '',
    comment: { commentId, leadId, userId: user.userId, commentText, createdDate: formatTelecallerDate(now), createdTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` },
  }
}

/** Sort a cloned comment list in chronological order for the lead detail view. @param {Array} comments @returns {Array} */
export function sortLeadComments(comments) {
  /** Compare comments by their local date/time, then by stable comment ID. @param {object} first @param {object} second @returns {number} */
  function compareComments(first, second) {
    return `${first.createdDate} ${first.createdTime} ${first.commentId}`.localeCompare(`${second.createdDate} ${second.createdTime} ${second.commentId}`)
  }
  return [...comments].sort(compareComments)
}

/** Remove one lead and every related mutable record collection to preserve references. @param {object} collections @param {string} leadId @returns {object} */
export function removeLeadReferences(collections, leadId) {
  /** Keep only records not tied to the removed lead. @param {object} record @returns {boolean} */
  function belongsToOtherLead(record) { return record.leadId !== leadId }
  return {
    leads: collections.leads.filter(belongsToOtherLead),
    followups: collections.followups.filter(belongsToOtherLead),
    comments: collections.comments.filter(belongsToOtherLead),
    assignments: collections.assignments.filter(belongsToOtherLead),
    transfers: collections.transfers.filter(belongsToOtherLead),
    history: (collections.history || []).filter(belongsToOtherLead),
    activity: (collections.activity || []).filter(belongsToOtherLead),
  }
}
