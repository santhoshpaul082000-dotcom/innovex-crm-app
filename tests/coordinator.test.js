import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leads, users } from '../src/utils/mockData.js'
import { buildRegistrationRows, canCloseRegistration, completeFollowupsForClosedLead, createRegistrationClosure, filterRegistrationRows, paginateRegistrationRows, sortRegistrationRows, synchronizeRegistrationFollowup } from '../src/features/coordinator/utils/coordinatorData.js'
import { createHistoryEntry } from '../src/features/allLeads/utils/leadWorkflows.js'
import { hasOverduePendingFollowup } from '../src/utils/followupUtils.js'

const coordinator = users.find(isCoordinator)
const registrationLead = leads.find(isRegistration)

/** Find an active Coordinator user fixture. @param {object} user @returns {boolean} */
function isCoordinator(user) { return user.active && user.role === 'Center Coordinator' }
/** Find a Registration lead fixture. @param {object} lead @returns {boolean} */
function isRegistration(lead) { return lead.leadStatus === 'Registration' }
/** Find a Telecaller user fixture. @param {object} user @returns {boolean} */
function isTelecaller(user) { return user.role === 'Telecaller' }

/** Verify Registration lead rows resolve active source staff without changing mock records. */
test('Coordinator registration rows list Registration records and resolve assigned staff', function testRegistrationRows() {
  const rows = buildRegistrationRows(leads, users)
  assert.ok(rows.length > 0)
  assert.ok(rows.every(isRegistrationRow))
  assert.equal(rows.find(matchesSample).user.userId, registrationLead.assignedSalespersonId)
  assert.equal(buildRegistrationRows(leads, users).find(matchesSample).lead.leadStatus, 'Registration')
  /** Confirm each table item remains in the Registration stage. @param {object} row @returns {boolean} */
  function isRegistrationRow(row) { return row.lead.leadStatus === 'Registration' && Boolean(row.user.fullName) }
  /** Resolve the known sample lead row. @param {object} row @returns {boolean} */
  function matchesSample(row) { return row.lead.leadId === registrationLead.leadId }
})

/** Verify Coordinator registration search, source/priority/assignee filters, sorting, and paging. */
test('Coordinator registration table data supports filters, sorting, and pagination', function testRegistrationFilters() {
  const rows = buildRegistrationRows(leads, users)
  const selected = filterRegistrationRows(rows, { query: registrationLead.leadId, source: registrationLead.leadSource, priority: registrationLead.priority, assignedUserId: registrationLead.assignedSalespersonId })
  assert.equal(selected.length, 1)
  assert.equal(selected[0].lead.leadId, registrationLead.leadId)
  assert.equal(sortRegistrationRows(rows, 'fullName', 'asc')[0].lead.fullName, [...rows].map(leadName).sort()[0])
  assert.ok(paginateRegistrationRows(rows, 9, 2).page <= Math.max(1, Math.ceil(rows.length / 2)))
  /** Read one lead's name for sort expectation. @param {object} row @returns {string} */
  function leadName(row) { return row.lead.fullName }
})

/** Verify only active Coordinators can close Registration leads, and other role/stage requests fail. */
test('Only active Center Coordinators may close Registration leads', function testClosurePermissions() {
  assert.equal(canCloseRegistration(coordinator, registrationLead), true)
  assert.equal(canCloseRegistration(users.find(isInactiveCoordinator), registrationLead), false)
  assert.equal(canCloseRegistration(users.find(isTelecaller), registrationLead), false)
  assert.equal(canCloseRegistration(coordinator, { ...registrationLead, leadStatus: 'Walked-in' }), false)
  /** Find an inactive Coordinator fixture. @param {object} user @returns {boolean} */
  function isInactiveCoordinator(user) { return !user.active && user.role === 'Center Coordinator' }
})

/** Verify a valid closure updates status in a cloned record and tracks old/new values with actor and timestamp. */
test('Coordinator closure changes status and appends normalized audit history', function testClosureHistory() {
  const history = []
  const result = createRegistrationClosure({ actor: coordinator, lead: registrationLead, history, createHistoryEntry, now: new Date(2026, 11, 17, 11, 45) })
  assert.equal(result.lead.leadStatus, 'Closed')
  assert.equal(registrationLead.leadStatus, 'Registration')
  assert.equal(result.historyEntry.previousValue, 'Registration')
  assert.equal(result.historyEntry.newValue, 'Closed')
  assert.equal(result.historyEntry.performedByUserId, coordinator.userId)
  assert.equal(result.historyEntry.time, '11:45')
  const related = completeFollowupsForClosedLead([{ leadId: registrationLead.leadId, status: 'Pending' }, { leadId: 'L-other', status: 'Pending' }], registrationLead.leadId)
  assert.equal(related[0].status, 'Completed')
  assert.equal(related[1].status, 'Pending')
  assert.throws(() => createRegistrationClosure({ actor: users.find(isTelecaller), lead: registrationLead, history, createHistoryEntry }), /active Center Coordinator/)
})

/** Verify Coordinator schedule edits replace the pending deadline or remove it without touching completed history. */
test('Coordinator follow-up edits reschedule or clear only pending session records', function testRegistrationFollowupSchedule() {
  const records = [
    { followUpId: 'FU-old', leadId: registrationLead.leadId, assignedUserId: 'U001', followUpDate: '2026-12-15', followUpTime: '10:00', status: 'Pending' },
    { followUpId: 'FU-done', leadId: registrationLead.leadId, assignedUserId: 'U001', followUpDate: '2026-12-10', followUpTime: '10:00', status: 'Completed' },
    { followUpId: 'FU-other', leadId: 'L-other', assignedUserId: 'U001', followUpDate: '2026-12-18', followUpTime: '10:00', status: 'Pending' },
  ]
  const moved = synchronizeRegistrationFollowup(records, { ...registrationLead, assignedSalespersonId: 'U002', followUpDate: '2026-12-20', followUpTime: '14:00' }, coordinator)
  assert.equal(moved[0].followUpDate, '2026-12-20')
  assert.equal(moved[0].assignedUserId, 'U002')
  assert.equal(records[0].followUpDate, '2026-12-15')
  const cleared = synchronizeRegistrationFollowup(moved, { ...registrationLead, followUpDate: '' }, coordinator)
  assert.equal(cleared.some(isPendingForLead), false)
  assert.equal(cleared.some(isCompletedForLead), true)
  assert.equal(cleared.some(isOtherLead), true)
  /** Find a pending follow-up attached to the test registration. @param {object} item @returns {boolean} */
  function isPendingForLead(item) { return item.leadId === registrationLead.leadId && item.status === 'Pending' }
  /** Find retained completed follow-up history. @param {object} item @returns {boolean} */
  function isCompletedForLead(item) { return item.leadId === registrationLead.leadId && item.status === 'Completed' }
  /** Find preserved follow-up belonging to another lead. @param {object} item @returns {boolean} */
  function isOtherLead(item) { return item.leadId === 'L-other' }
})

/** Verify overdue row highlighting ignores completed and rescheduled reminders and uses the local deadline. */
test('Overdue follow-up checks include pending expired deadlines only', function testDeadlineHighlight() {
  const lead = { leadId: 'L-DEADLINE' }
  const now = new Date(2026, 11, 17, 10, 0)
  assert.equal(hasOverduePendingFollowup(lead, [reminder('Pending', '2026-12-16')], now), true)
  assert.equal(hasOverduePendingFollowup(lead, [reminder('Completed', '2026-12-16')], now), false)
  assert.equal(hasOverduePendingFollowup(lead, [reminder('Pending', '2026-12-18')], now), false)
  assert.equal(hasOverduePendingFollowup(lead, [reminder('Pending', '2026-12-17', '10:30')], now), false)
  assert.equal(hasOverduePendingFollowup(lead, [reminder('Pending', '2026-12-17', '09:30')], now), true)
  /** Create a minimal reminder fixture for the shared deadline calculation. @param {string} status @param {string} date @param {string} time @returns {object} */
  function reminder(status, date, time = '') { return { leadId: lead.leadId, status, followUpDate: date, followUpTime: time } }
})
