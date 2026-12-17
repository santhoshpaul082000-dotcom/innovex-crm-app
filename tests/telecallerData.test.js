import assert from 'node:assert/strict'
import test from 'node:test'
import { followups, leads, users } from '../src/utils/mockData.js'
import { buildFollowupRows, buildLeadRows, canTransferLead, createLeadTransfer, filterTelecallerRows, formatTelecallerDate, getFollowupDisplayStatus, normalizePhoneNumber, paginateRows, sortTelecallerRows, validateLeadDraft } from '../src/features/telecaller/utils/telecallerData.js'

/** Verify mobile formatting accepts Indian ten-digit numbers and rejects malformed values. */
test('phone normalization validates and formats Indian mobile numbers', function testPhoneNormalization() {
  assert.equal(normalizePhoneNumber('+91 (90001) 10000'), '+91 90001 10000')
  assert.equal(normalizePhoneNumber('9000110000'), '+91 90001 10000')
  assert.equal(normalizePhoneNumber('12345'), null)
  assert.equal(normalizePhoneNumber('abc9000110000'), null)
})

/** Verify lead rows resolve assigned staff and support combined search and column filters. */
test('lead rows resolve names and combine search and column filters', function testLeadRowsAndFilters() {
  const rows = buildLeadRows(leads, users)
  const match = filterTelecallerRows(rows, { query: 'ananya', source: 'Inbound', priority: leads[0].priority })
  assert.equal(match.length, 1)
  assert.equal(match[0].lead.leadId, leads[0].leadId)
  assert.equal(match[0].user.fullName, 'Asha Menon')
  assert.equal(filterTelecallerRows(rows, { assignedUserId: 'U002' }).every((row) => row.user.userId === 'U002'), true)
})

/** Verify sortable table views clone their inputs and clamp result pagination. */
test('table sorting and pagination are stable, sortable, and clamped', function testSortingAndPagination() {
  const rows = buildLeadRows(leads, users)
  const firstId = rows[0].lead.leadId
  const ascending = sortTelecallerRows(rows, 'fullName', 'asc')
  const descending = sortTelecallerRows(rows, 'fullName', 'desc')
  assert.equal(rows[0].lead.leadId, firstId)
  assert.notEqual(ascending[0].lead.fullName, descending[0].lead.fullName)
  const page = paginateRows(ascending, 999, 8)
  assert.equal(page.page, 5)
  assert.equal(page.rows.length, 4)
  assert.equal(page.totalItems, 36)
})

/** Verify displayed follow-up states honor completed records and local calendar due dates. */
test('follow-up rows distinguish pending, completed, and expired status', function testFollowupStatuses() {
  const todayRows = buildFollowupRows(followups, leads, users, '2026-12-17')
  assert.ok(todayRows.some((row) => row.status === 'Pending'))
  assert.ok(todayRows.some((row) => row.status === 'Completed'))
  assert.ok(todayRows.some((row) => row.status === 'Expired'))
  assert.equal(getFollowupDisplayStatus({ followUpDate: '2026-12-16', status: 'Completed' }, '2026-12-17'), 'Completed')
  assert.equal(getFollowupDisplayStatus({ followUpDate: '2026-12-18', status: 'Expired' }, '2026-12-17'), 'Pending')
})

/** Verify transfer updates, eligibility, destination validation, and local audit timestamps. */
test('transfer changes lead assignment/status and prevents duplicate or invalid transfers', function testTransferFlow() {
  const lead = leads.find(hasTransferableStatus)
  const counsellor = users.find(isCounsellor)
  const now = new Date(2026, 11, 17, 14, 9)
  assert.equal(canTransferLead(lead, []), true)
  const result = createLeadTransfer({ lead, destinationUser: counsellor, users, transferHistory: [], now })
  assert.equal(result.lead.leadStatus, 'Walked-in')
  assert.equal(result.lead.assignedSalespersonId, counsellor.userId)
  assert.equal(result.transfer.sourceUserId, lead.assignedSalespersonId)
  assert.equal(result.transfer.destinationRole, 'Counsellor')
  assert.equal(result.transfer.transferDate, formatTelecallerDate(now))
  assert.equal(result.transfer.transferTime, '14:09')
  assert.equal(canTransferLead(lead, [result.transfer]), false)
  assert.throws(() => createLeadTransfer({ lead, destinationUser: counsellor, users, transferHistory: [result.transfer], now }), /already been transferred/)
  assert.throws(() => createLeadTransfer({ lead, destinationUser: users[0], users, transferHistory: [], now }), /active counsellor/)

  /** Find an initial/follow-up lead that can be transferred in this fixture. @param {object} item @returns {boolean} */
  function hasTransferableStatus(item) { return ['New / Initial', 'Follow-up'].includes(item.leadStatus) }
  /** Find a staff member eligible to receive a transferred lead. @param {object} item @returns {boolean} */
  function isCounsellor(item) { return item.role === 'Counsellor' && item.active }
})

/** Verify lead edit validation catches phone collisions and accepts permitted fields. */
test('lead edit validation checks required data, priority, dates, and duplicate phones', function testLeadDraftValidation() {
  const lead = leads[0]
  const unchanged = { fullName: lead.fullName, phone: lead.phone, email: lead.email, priority: 'High', followUpDate: '2026-12-18', followUpTime: '' }
  assert.equal(validateLeadDraft(unchanged, lead, leads).valid, true)
  const duplicate = { ...unchanged, phone: leads[1].phone }
  assert.ok(validateLeadDraft(duplicate, lead, leads).errors.some(isPhoneError))
  const invalid = { ...unchanged, fullName: '', phone: '123', priority: 'Urgent', followUpDate: '2026-02-30' }
  assert.equal(validateLeadDraft(invalid, lead, leads).valid, false)

  /** Identify the duplicate-phone error returned by the lead validator. @param {string} error @returns {boolean} */
  function isPhoneError(error) { return error.includes('phone number already') }
})
