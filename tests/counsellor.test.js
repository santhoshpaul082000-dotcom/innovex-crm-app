import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leads, users } from '../src/utils/mockData.js'
import { buildCounsellorRows, formatCounsellingSchedule, synchronizeCounsellingFollowups, validateCounsellingDraft } from '../src/features/counsellor/utils/counsellorData.js'
import { createHistoryEntry, createRoleBasedTransfer, createTransferAssignment, getLeadTransferPlan, reassignOpenFollowups, canCommentOnLead } from '../src/features/allLeads/utils/leadWorkflows.js'
import { createLeadComment, sortLeadComments, buildLeadTimeline } from '../src/features/allLeads/utils/leadManagement.js'

const counsellor = users.find(isCounsellor)
const coordinator = users.find(isCoordinator)
const telecaller = users.find(isTelecaller)

/** Find an active Counsellor actor from mock staff. @param {object} user @returns {boolean} */
function isCounsellor(user) { return user.role === 'Counsellor' && user.active }
/** Find an active Center Coordinator actor from mock staff. @param {object} user @returns {boolean} */
function isCoordinator(user) { return user.role === 'Center Coordinator' && user.active }
/** Find an active Telecaller actor from mock staff. @param {object} user @returns {boolean} */
function isTelecaller(user) { return user.role === 'Telecaller' && user.active }
/** Create a mock Walked-in lead assigned to the chosen counsellor without editing JSON fixtures. @param {object} overrides @returns {object} */
function makeWalkedInLead(overrides = {}) { return { ...leads[0], leadId: 'L-TEST-COUNSELLOR', leadStatus: 'Walked-in', assignedSalespersonId: counsellor.userId, followUpDate: '', followUpTime: '', ...overrides } }

/** Confirm Counsellor queues only include Walked-in leads currently owned by the selected person and preserve source records. */
test('Counsellor rows are scoped to assigned Walked-in leads and derive handoff date', function testCounsellorLeadVisibility() {
  const first = makeWalkedInLead()
  const second = makeWalkedInLead({ leadId: 'L-TEST-OTHER', assignedSalespersonId: users.filter(isCounsellor)[1].userId })
  const outOfStage = makeWalkedInLead({ leadId: 'L-TEST-REG', leadStatus: 'Registration' })
  const rows = buildCounsellorRows({ leads: [first, second, outOfStage], users, counsellorId: counsellor.userId, transfers: [{ leadId: first.leadId, destinationRole: 'Counsellor', transferDate: '2026-12-16' }] })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].lead.walkedInDate, '2026-12-16')
  assert.equal(first.walkedInDate, undefined)
})

/** Confirm Counsellor form validation handles required courses, optional time, and malformed dates. */
test('Counselling draft validates course, outcome, and optional follow-up fields', function testCounsellingValidation() {
  const lead = makeWalkedInLead()
  const valid = { interestedProgram: 'Cloud Engineering', counsellingRemarks: 'Discussed syllabus.', studentRequirements: 'Weekend batch', counsellingOutcome: 'Needs follow-up', followUpDate: '2026-12-22', followUpTime: '' }
  assert.equal(validateCounsellingDraft(valid, lead, [lead]).valid, true)
  const invalid = validateCounsellingDraft({ ...valid, interestedProgram: ' ', followUpDate: '2026-02-30', followUpTime: '25:90' }, lead, [lead])
  assert.equal(invalid.valid, false)
  assert.equal(invalid.errors.some(isCourseError), true)
  assert.equal(formatCounsellingSchedule({ followUpDate: '2026-12-22', followUpTime: '' }), '2026-12-22')
  /** Identify the required course validation message. @param {string} error @returns {boolean} */
  function isCourseError(error) { return error.includes('course or program') }
})

/** Verify counselling follow-up scheduling adds, reschedules, clears, and preserves unrelated/completed session records. */
test('Counsellor follow-up scheduling stays in session state and retains completed history', function testCounsellingFollowups() {
  const lead = makeWalkedInLead({ followUpDate: '2026-12-24', followUpTime: '14:30' })
  const records = [
    { followUpId: 'FU-0099', leadId: lead.leadId, status: 'Pending', followUpDate: '2026-12-20', followUpTime: '11:00' },
    { followUpId: 'FU-0100', leadId: lead.leadId, status: 'Completed', followUpDate: '2026-12-10', followUpTime: '09:00' },
    { followUpId: 'FU-0101', leadId: 'L-other', status: 'Pending', followUpDate: '2026-12-21', followUpTime: '12:00' },
  ]
  const scheduled = synchronizeCounsellingFollowups(records, lead, counsellor, new Date(2026, 11, 17, 10, 30))
  assert.equal(scheduled.length, 3)
  assert.equal(scheduled[0].followUpDate, lead.followUpDate)
  assert.equal(scheduled[0].followUpTime, lead.followUpTime)
  assert.equal(records[0].followUpDate, '2026-12-20')
  const cleared = synchronizeCounsellingFollowups(scheduled, { ...lead, followUpDate: '' }, counsellor)
  assert.equal(cleared.some(isLeadPending), false)
  assert.equal(cleared.some(isCompleted), true)
  assert.equal(cleared.some(isUnrelated), true)
  /** Identify a still-pending follow-up for the lead. @param {object} record @returns {boolean} */
  function isLeadPending(record) { return record.leadId === lead.leadId && record.status === 'Pending' }
  /** Identify completed history for the lead. @param {object} record @returns {boolean} */
  function isCompleted(record) { return record.leadId === lead.leadId && record.status === 'Completed' }
  /** Identify the unrelated lead reminder. @param {object} record @returns {boolean} */
  function isUnrelated(record) { return record.leadId === 'L-other' }
})

/** Confirm a Counsellor can only comment on owned Walked-in leads and events receive stable timeline metadata. */
test('Counsellor comments are role scoped and auditable', function testCounsellorComments() {
  const lead = makeWalkedInLead()
  assert.equal(canCommentOnLead({ actor: counsellor, lead }), true)
  assert.equal(canCommentOnLead({ actor: telecaller, lead }), false)
  const comments = []
  const result = createLeadComment({ leadId: lead.leadId, text: 'Needs weekend classes.', user: counsellor, comments, now: new Date(2026, 11, 17, 10, 30) })
  assert.equal(result.valid, true)
  assert.deepEqual(sortLeadComments([result.comment]), [result.comment])
  const history = [createHistoryEntry({ history: [], leadId: lead.leadId, actionType: 'counselling-updated', previousValue: '', newValue: 'Needs follow-up', performedByUserId: counsellor.userId, details: 'Counselling recorded.', now: new Date(2026, 11, 17, 10, 31) })]
  const timeline = buildLeadTimeline({ lead, users, historyRecords: history })
  assert.equal(timeline[0].userRole, 'Counsellor')
  assert.equal(timeline[0].eventTime, '10:31')
})

/** Confirm an eligible Counsellor handoff updates Registration status, records assignment, and moves open follow-up ownership. */
test('Counsellor transfer records Center Coordinator assignment and status history', function testRegistrationTransfer() {
  const lead = makeWalkedInLead()
  const plan = getLeadTransferPlan({ lead, actor: counsellor, users, transfers: [] })
  assert.equal(plan.nextStatus, 'Registration')
  assert.equal(plan.destinationRole, 'Center Coordinator')
  const result = createRoleBasedTransfer({ lead, actor: counsellor, destinationUser: coordinator, users, transfers: [], plan, now: new Date(2026, 11, 17, 12, 5) })
  assert.equal(result.lead.leadStatus, 'Registration')
  assert.equal(result.lead.assignedSalespersonId, coordinator.userId)
  assert.equal(result.transfer.sourceRole, 'Counsellor')
  assert.equal(createTransferAssignment({ lead, actor: counsellor, recipient: coordinator, users, assignments: [] }).assignedToUserId, coordinator.userId)
  assert.equal(getLeadTransferPlan({ lead: result.lead, actor: coordinator, users, transfers: [result.transfer] }), null)
  const moved = reassignOpenFollowups([{ leadId: lead.leadId, status: 'Pending' }, { leadId: lead.leadId, status: 'Completed' }], lead.leadId, coordinator.userId)
  assert.equal(moved[0].assignedUserId, coordinator.userId)
  assert.equal(moved[1].assignedUserId, undefined)
})
