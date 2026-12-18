/** Return Registration leads joined to assigned staff without mutating the input collections. @param {Array<object>} leads @param {Array<object>} users @returns {Array<object>} */
export function buildRegistrationRows(leads, users) {
  const staffById = new Map(users.map(indexStaff))
  return leads.filter(isRegistration).map(joinAssignedStaff)

  /** Index staff records by stable user ID for row lookup. @param {object} user @returns {[string, object]} */
  function indexStaff(user) { return [user.userId, user] }
  /** Keep only active registration-stage records. @param {object} lead @returns {boolean} */
  function isRegistration(lead) { return lead.leadStatus === 'Registration' }
  /** Attach the staff display record and report broken references clearly. @param {object} lead @returns {object} */
  function joinAssignedStaff(lead) {
    const assignedUser = staffById.get(lead.assignedSalespersonId)
    if (!assignedUser) throw new Error(`Registration lead ${lead.leadId} has no assigned staff record.`)
    return { lead: { ...lead }, user: assignedUser }
  }
}

/** Filter Registration rows by search phrase, source, priority, and assigned staff ID. @param {Array<object>} rows @param {object} filters @returns {Array<object>} */
export function filterRegistrationRows(rows, filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase()
  return rows.filter(matchesFilters)

  /** Apply all selected values to one row. @param {object} row @returns {boolean} */
  function matchesFilters(row) {
    const lead = row.lead
    const searchable = `${lead.leadId} ${lead.fullName} ${lead.phone} ${lead.email || ''}`.toLowerCase()
    return (!query || searchable.includes(query)) && (!filters.source || lead.leadSource === filters.source) && (!filters.priority || lead.priority === filters.priority) && (!filters.assignedUserId || lead.assignedSalespersonId === filters.assignedUserId)
  }
}

const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 }

/** Sort a copy of Registration rows by a lead field and requested direction. @param {Array<object>} rows @param {string} key @param {'asc'|'desc'} direction @returns {Array<object>} */
export function sortRegistrationRows(rows, key, direction = 'asc') {
  const multiplier = direction === 'desc' ? -1 : 1
  return [...rows].sort(compareRows)

  /** Compare stable row values without changing source order. @param {object} first @param {object} second @returns {number} */
  function compareRows(first, second) {
    if (key === 'priority') return ((PRIORITY_RANK[first.lead.priority] ?? 9) - (PRIORITY_RANK[second.lead.priority] ?? 9)) * multiplier
    return String(first.lead[key] || '').localeCompare(String(second.lead[key] || ''), undefined, { numeric: true }) * multiplier
  }
}

/** Paginate a copied Registration row list and clamp to the current valid page. @param {Array<object>} rows @param {number} requestedPage @param {number} pageSize @returns {object} */
export function paginateRegistrationRows(rows, requestedPage, pageSize = 8) {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const page = Math.min(Math.max(1, requestedPage), totalPages)
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), page, pageSize, totalPages, totalItems: rows.length }
}

/** Confirm an active Center Coordinator may close a lead that remains in Registration. @param {object} actor @param {object} lead @returns {boolean} */
export function canCloseRegistration(actor, lead) { return Boolean(actor?.active && actor.role === 'Center Coordinator' && lead?.leadStatus === 'Registration') }

/** Validate an active Coordinator closure and return the closed lead with a session audit event. @param {object} options @returns {{lead: object, historyEntry: object}} */
export function createRegistrationClosure({ actor, lead, history, createHistoryEntry, now = new Date() }) {
  if (!canCloseRegistration(actor, lead)) throw new Error('Only an active Center Coordinator can close a lead in Registration.')
  return {
    lead: { ...lead, leadStatus: 'Closed' },
    historyEntry: createHistoryEntry({ history, leadId: lead.leadId, actionType: 'status-change', previousValue: 'Registration', newValue: 'Closed', performedByUserId: actor.userId, details: 'Center Coordinator closed the registration.', now }),
  }
}

/** Synchronize the pending follow-up for an edited Registration and preserve unrelated/completed records. @param {Array<object>} records @param {object} lead @param {object} actor @returns {Array<object>} */
export function synchronizeRegistrationFollowup(records, lead, actor) {
  const pendingIndex = records.findIndex(isPendingLeadFollowup)
  if (!lead.followUpDate) return records.filter(keepFollowup)
  if (pendingIndex < 0) return [...records, createFollowup()]
  return records.map(updatePending)

  /** Find the first pending reminder for this lead. @param {object} item @returns {boolean} */
  function isPendingLeadFollowup(item) { return item.leadId === lead.leadId && item.status === 'Pending' }
  /** Preserve completed audit records and other lead schedules when clearing the current deadline. @param {object} item @returns {boolean} */
  function keepFollowup(item) { return item.leadId !== lead.leadId || item.status === 'Completed' }
  /** Update the pending reminder deadline to the saved lead schedule. @param {object} item @param {number} index @returns {object} */
  function updatePending(item, index) { return index === pendingIndex ? { ...item, assignedUserId: lead.assignedSalespersonId, followUpDate: lead.followUpDate, followUpTime: lead.followUpTime || '', status: 'Pending', notes: 'Updated from Center Coordinator registration editor.' } : item }
  /** Create a new session-only pending schedule with a collision-free local ID. @returns {object} */
  function createFollowup() {
    const id = `F-LOCAL-${lead.leadId}`
    const uniqueId = records.some(matchesId) ? `${id}-${records.length + 1}` : id
    return { followUpId: uniqueId, leadId: lead.leadId, assignedUserId: actor.userId, followUpDate: lead.followUpDate, followUpTime: lead.followUpTime || '', status: 'Pending', notes: 'Scheduled from the Center Coordinator registration editor.' }
    /** Check whether a follow-up ID is already used. @param {object} item @returns {boolean} */
    function matchesId(item) { return item.followUpId === id }
  }
}

/** End pending follow-up reminders when the related lead is closed and retain them as session history. @param {Array<object>} records @param {string} leadId @returns {Array<object>} */
export function completeFollowupsForClosedLead(records, leadId) {
  return records.map(completeMatchingFollowup)

  /** Mark pending reminders for the closed lead complete while preserving all other records. @param {object} followup @returns {object} */
  function completeMatchingFollowup(followup) {
    return followup.leadId === leadId && followup.status === 'Pending' ? { ...followup, status: 'Completed', notes: 'Closed with registration; no further follow-up required.' } : followup
  }
}
