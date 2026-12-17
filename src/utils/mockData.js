import assignments from '../data/assignments.json' with { type: 'json' }
import comments from '../data/comments.json' with { type: 'json' }
import dashboard from '../data/dashboard.json' with { type: 'json' }
import followups from '../data/followups.json' with { type: 'json' }
import leads from '../data/leads.json' with { type: 'json' }
import notifications from '../data/notifications.json' with { type: 'json' }
import users from '../data/users.json' with { type: 'json' }
import { displayLeadStatus } from './leadStatus.js'

export { assignments, comments, dashboard, followups, leads, notifications, users }

/** Find one mock lead by its stable lead ID; returns null when it does not exist. */
export function findLeadById(leadId) {
  return leads.find((lead) => lead.leadId === leadId) ?? null
}

/** Find one mock staff member by their stable user ID; returns null when absent. */
export function findUserById(userId) {
  return users.find((user) => user.userId === userId) ?? null
}

function matchesFilter(value, filter) {
  if (filter === undefined || filter === null || filter === '') return true
  return Array.isArray(filter) ? filter.includes(value) : value === filter
}

/** Filter mock leads by any combination of status, priority, source, and assigned user. */
export function filterLeads({ status, priority, source, assignedUserId } = {}) {
  const normalizedStatus = Array.isArray(status) ? status.map(displayLeadStatus) : status ? displayLeadStatus(status) : status
  return leads.filter((lead) =>
    matchesFilter(displayLeadStatus(lead.leadStatus), normalizedStatus) &&
    matchesFilter(lead.priority, priority) &&
    matchesFilter(lead.leadSource, source) &&
    matchesFilter(lead.assignedSalespersonId, assignedUserId),
  )
}

/** Return all mock comments attached to a lead. */
export function getCommentsByLeadId(leadId) {
  return comments.filter((comment) => comment.leadId === leadId)
}

/** Return all mock follow-up records attached to a lead. */
export function getFollowupsByLeadId(leadId) {
  return followups.filter((followup) => followup.leadId === leadId)
}
