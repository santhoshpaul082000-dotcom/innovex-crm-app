import { displayLeadStatus, isNewLeadStatus } from '../../../utils/leadStatus.js'

const PHONE_PATTERN = /^[6-9]\d{9}$/
const PRIORITIES = new Set(['High', 'Medium', 'Low'])
const TRANSFERABLE_STATUSES = new Set(['New Lead', 'Follow-up'])

/** Convert a valid Indian mobile phone to a consistent +91 display value. @param {string} value @returns {string|null} */
export function normalizePhoneNumber(value) {
  if (/[^0-9+()\s-]/.test(String(value || ''))) return null
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2)
  if (!PHONE_PATTERN.test(digits)) return null
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
}

/** Resolve a follow-up's display status from completion state and its local due date. @param {object} followup @param {string} today @returns {'Pending'|'Completed'|'Expired'} */
export function getFollowupDisplayStatus(followup, today) {
  if (followup.status === 'Completed') return 'Completed'
  return followup.followUpDate < today ? 'Expired' : 'Pending'
}

/** Build cloned lead rows with assigned staff names for inbound/outbound tables. @param {Array} leads @param {Array} users @returns {Array} */
export function buildLeadRows(leads, users) {
  const usersById = new Map()
  for (const user of users) usersById.set(user.userId, user)
  const rows = []
  for (const lead of leads) {
    const user = usersById.get(lead.assignedSalespersonId)
    if (!user) throw new Error(`Lead ${lead.leadId} has no assigned salesperson record.`)
    rows.push({ lead: { ...lead }, user, status: lead.leadStatus, followup: null })
  }
  return rows
}

/** Join cloned follow-up, lead, and staff data and calculate its current display status. @param {Array} followups @param {Array} leads @param {Array} users @param {string} today @returns {Array} */
export function buildFollowupRows(followups, leads, users, today) {
  const leadsById = new Map()
  const usersById = new Map()
  for (const lead of leads) leadsById.set(lead.leadId, lead)
  for (const user of users) usersById.set(user.userId, user)
  const rows = []
  for (const followup of followups) {
    const lead = leadsById.get(followup.leadId)
    const user = usersById.get(followup.assignedUserId)
    if (!lead || !user) throw new Error(`Follow-up ${followup.followUpId} has a missing lead or assigned user.`)
    const clonedFollowup = { ...followup }
    rows.push({ lead: { ...lead }, user, followup: clonedFollowup, status: getFollowupDisplayStatus(clonedFollowup, today) })
  }
  return rows
}

/** Filter table rows by name/ID/phone search and the selected lead fields. @param {Array} rows @param {{query?: string, status?: string, priority?: string, source?: string, assignedUserId?: string}} filters @returns {Array} */
export function filterTelecallerRows(rows, filters = {}) {
  const query = (filters.query || '').trim().toLowerCase()
  const result = []
  for (const row of rows) {
    const searchable = `${row.lead.leadId} ${row.lead.fullName} ${row.lead.phone} ${row.lead.email || ''}`.toLowerCase()
    if (query && !searchable.includes(query)) continue
    if (filters.status && displayLeadStatus(row.status) !== displayLeadStatus(filters.status)) continue
    if (filters.priority && row.lead.priority !== filters.priority) continue
    if (filters.source && row.lead.leadSource !== filters.source) continue
    if (filters.assignedUserId && row.user.userId !== filters.assignedUserId) continue
    result.push(row)
  }
  return result
}

const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 }

/** Sort copied table rows by a lead or follow-up field without mutating source arrays. @param {Array} rows @param {string} key @param {'asc'|'desc'} direction @returns {Array} */
export function sortTelecallerRows(rows, key, direction = 'asc') {
  const multiplier = direction === 'desc' ? -1 : 1
  function getValue(row) {
    if (key === 'followUpDate' || key === 'followUpTime') return row.followup?.[key] || ''
    if (key === 'assignedSalesperson') return row.user.fullName
    return row.lead[key] ?? ''
  }
  /** Compare two table rows according to the requested sort field. @param {object} first @param {object} second @returns {number} */
  function compareRows(first, second) {
    if (key === 'priority') return ((PRIORITY_RANK[first.lead.priority] ?? 9) - (PRIORITY_RANK[second.lead.priority] ?? 9)) * multiplier
    return String(getValue(first)).localeCompare(String(getValue(second)), undefined, { numeric: true, sensitivity: 'base' }) * multiplier
  }
  return [...rows].sort(compareRows)
}

/** Return a clamped page slice and pagination counts. @param {Array} rows @param {number} requestedPage @param {number} pageSize @returns {{rows: Array, page: number, pageSize: number, totalItems: number, totalPages: number}} */
export function paginateRows(rows, requestedPage, pageSize = 8) {
  const totalItems = rows.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const page = Math.min(Math.max(1, requestedPage), totalPages)
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), page, pageSize, totalItems, totalPages }
}

/** Check whether a lead can still be transferred from a telecaller to counselling. @param {object} lead @param {Array} transferHistory @returns {boolean} */
export function canTransferLead(lead, transferHistory) {
  /** Detect an earlier transfer for the selected lead. @param {object} item @returns {boolean} */
  function hasPriorTransfer(item) { return item.leadId === lead?.leadId }
  return Boolean(lead && (isNewLeadStatus(lead.leadStatus) || TRANSFERABLE_STATUSES.has(lead.leadStatus)) && !(transferHistory || []).some(hasPriorTransfer))
}

/** Format a local Date as an ISO calendar date without converting through UTC. @param {Date} date @returns {string} */
export function formatTelecallerDate(date) {
  /** Pad a date component to two digits. @param {number} value @returns {string} */
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Create a validated transfer update and immutable transfer history entry. @param {{lead: object, destinationUser: object, users: Array, transferHistory: Array, now?: Date}} options @returns {{lead: object, transfer: object}} */
export function createLeadTransfer({ lead, destinationUser, users, transferHistory, now = new Date() }) {
  /** Confirm the proposed recipient exists in the current staff data. @param {object} user @returns {boolean} */
  function isDestinationUser(user) { return user.userId === destinationUser?.userId }
  const sourceUser = findStaffUser(users, lead?.assignedSalespersonId)
  const history = transferHistory || []
  if (!canTransferLead(lead, history)) throw new Error('This lead has already been transferred or is not eligible for transfer.')
  if (!sourceUser?.active || sourceUser.role !== 'Telecaller') throw new Error('Only leads currently assigned to an active Telecaller can use this transfer path.')
  if (destinationUser?.role !== 'Counsellor' || !destinationUser.active || !users.some(isDestinationUser)) throw new Error('Choose an active counsellor to receive this lead.')
  const sourceUserId = lead.assignedSalespersonId
  const transfer = {
    transferId: getNextTransferId(history),
    leadId: lead.leadId,
    sourceUserId,
    sourceRole: 'Telecaller',
    destinationRole: 'Counsellor',
    destinationUserId: destinationUser.userId,
    transferredByUserId: sourceUserId,
    previousStatus: lead.leadStatus,
    newStatus: 'Walked-in',
    transferDate: formatTelecallerDate(now),
    transferTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
  }
  return { lead: { ...lead, leadStatus: 'Walked-in', assignedSalespersonId: destinationUser.userId }, transfer }
}

/** Find a staff user record from the provided role data. @param {Array} users @param {string} userId @returns {object|null} */
function findStaffUser(users, userId) {
  for (const user of users) if (user.userId === userId) return user
  return null
}

/** Generate a transfer ID that does not collide with existing history. @param {Array<object>} history @returns {string} */
function getNextTransferId(history) {
  let maxId = 0
  for (const entry of history) {
    const match = /^TR-(\d+)$/.exec(entry.transferId || '')
    if (match) maxId = Math.max(maxId, Number(match[1]))
  }
  return `TR-${String(maxId + 1).padStart(4, '0')}`
}

/** Validate editable lead fields and prevent duplicate phone numbers. @param {object} draft @param {object} lead @param {Array} allLeads @returns {{valid: boolean, errors: string[]}} */
export function validateLeadDraft(draft, lead, allLeads) {
  const errors = []
  const phone = normalizePhoneNumber(draft.phone)
  if (!draft.fullName?.trim()) errors.push('Enter the lead name.')
  if (!phone) errors.push('Enter a valid 10-digit Indian mobile number.')
  if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) errors.push('Enter a valid email address.')
  if (!PRIORITIES.has(draft.priority)) errors.push('Choose a valid priority.')
  if (draft.followUpDate && !isValidCalendarDate(draft.followUpDate)) errors.push('Enter a valid follow-up date.')
  if (draft.followUpTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.followUpTime)) errors.push('Enter a valid follow-up time.')
  if (draft.followUpTime && !draft.followUpDate) errors.push('Choose a follow-up date when entering a follow-up time.')
  /** Find a different lead with the same normalized phone number. @param {object} item @returns {boolean} */
  function isDuplicateLead(item) {
    return item.leadId !== lead.leadId && normalizePhoneNumber(item.phone) === phone
  }
  if (phone && allLeads.some(isDuplicateLead)) errors.push('That phone number already belongs to another lead.')
  return { valid: errors.length === 0, errors }
}

/** Validate a YYYY-MM-DD date using UTC calendar fields. @param {string} value @returns {boolean} */
function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const candidate = new Date(Date.UTC(year, month - 1, day))
  return candidate.getUTCFullYear() === year && candidate.getUTCMonth() === month - 1 && candidate.getUTCDate() === day
}
