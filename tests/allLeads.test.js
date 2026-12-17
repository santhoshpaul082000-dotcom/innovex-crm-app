import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assignments, comments, followups, leads, users } from '../src/utils/mockData.js'
import { buildAllLeadRows, buildLeadTimeline, createLeadActivity, createLeadComment, getAllowedLeadStatuses, getLeadPermissions, removeLeadReferences, sortLeadComments } from '../src/features/allLeads/utils/leadManagement.js'
import { buildInitialLeadHistory, canCommentOnLead, canTransitionLeadStatus, createHistoryEntry, createLeadAssignment, createRoleBasedTransfer, createTransferAssignment, getLeadTransferPlan, reassignOpenFollowups } from '../src/features/allLeads/utils/leadWorkflows.js'
import { filterTelecallerRows, paginateRows, sortTelecallerRows } from '../src/features/telecaller/utils/telecallerData.js'

const actor = users.find(isCoordinator)
const targetLead = leads[0]

/** Find the coordinator fixture used as the simulated active All Leads identity. @param {object} user @returns {boolean} */
function isCoordinator(user) { return user.role === 'Center Coordinator' }

/** Verify role permission sets prevent unauthorized source, assignment, status, delete, and transfer controls. */
test('All Leads role permissions limit edit, delete, comments, and transfer actions', function testLeadPermissions() {
  const telecallerPermissions = getLeadPermissions('Telecaller')
  const counsellorPermissions = getLeadPermissions('Counsellor')
  const coordinatorPermissions = getLeadPermissions(actor.role)
  assert.equal(telecallerPermissions.editAllFields, false)
  assert.equal(telecallerPermissions.deleteLead, false)
  assert.equal(counsellorPermissions.editStatus, false)
  assert.equal(counsellorPermissions.editAssignment, false)
  assert.equal(counsellorPermissions.transferLead, true)
  assert.equal(coordinatorPermissions.editAllFields, true)
  assert.equal(coordinatorPermissions.deleteLead, true)
  assert.deepEqual(getAllowedLeadStatuses('Counsellor'), [])
  assert.deepEqual(getAllowedLeadStatuses('Telecaller'), ['New Lead', 'Follow-up'])
  assert.equal(canTransitionLeadStatus({ role: 'Center Coordinator', previousStatus: 'Registration', nextStatus: 'Closed' }), false)
  assert.equal(canTransitionLeadStatus({ role: 'Center Coordinator', previousStatus: 'Walked-in', nextStatus: 'Registration' }), false)
})

/** Verify global search, filters, sorting, and pagination return only matching copied lead rows. */
test('All Leads rows search, filter, sort, and paginate consistently', function testLeadTableData() {
  const rows = buildAllLeadRows(leads, users)
  const searched = filterTelecallerRows(rows, { query: targetLead.email.slice(0, 6), status: targetLead.leadStatus, source: targetLead.leadSource, priority: targetLead.priority, assignedUserId: targetLead.assignedSalespersonId })
  assert.equal(searched.length, 1)
  assert.equal(searched[0].lead.leadId, targetLead.leadId)
  const sorted = sortTelecallerRows(rows, 'fullName', 'asc')
  assert.equal(sorted[0].lead.fullName, [...leads].map(getFullName).sort((a, b) => a.localeCompare(b))[0])
  assert.equal(paginateRows(sorted, 2, 8).rows.length, 8)
  assert.equal(rows[0].lead.leadId, leads[0].leadId)

  /** Select a lead name from its source record. @param {object} lead @returns {string} */
  function getFullName(lead) { return lead.fullName }
})

/** Verify comments are validated, uniquely named, and sorted chronologically for the timeline. */
test('All Leads comments validate and display in chronological order', function testLeadComments() {
  const blank = createLeadComment({ leadId: targetLead.leadId, text: ' ', user: actor, comments })
  const valid = createLeadComment({ leadId: targetLead.leadId, text: '  Called to confirm interest.  ', user: actor, comments, now: new Date(2026, 11, 17, 14, 5) })
  assert.equal(blank.valid, false)
  assert.equal(valid.valid, true)
  assert.equal(valid.comment.commentText, 'Called to confirm interest.')
  assert.equal(valid.comment.userId, actor.userId)
  const ordered = sortLeadComments([valid.comment, ...comments.filter(hasSameLead)])
  assert.equal(ordered.at(-1).commentId, valid.comment.commentId)
  assert.equal(ordered[0].commentId, 'C-001')

  /** Filter existing comments to one lead for ordering assertions. @param {object} comment @returns {boolean} */
  function hasSameLead(comment) { return comment.leadId === targetLead.leadId }
})

/** Verify lead history includes creation, assignment, comments, follow-ups, and sorted recent activity. */
test('All Leads timeline combines source history and current-session activity chronologically', function testLeadTimeline() {
  const activity = createLeadActivity({ leadId: targetLead.leadId, title: 'Status changed', details: 'New / Initial → Follow-up', user: actor, now: new Date(2026, 11, 17, 16, 20) })
  const timeline = buildLeadTimeline({ lead: targetLead, users, comments, followups, assignments, transfers: [], activity: [activity] })
  assert.ok(timeline.some(hasCreatedEvent))
  assert.ok(timeline.some(hasAssignmentEvent))
  assert.ok(timeline.some(hasCommentEvent))
  assert.ok(timeline.some(hasFollowupEvent))
  assert.equal(timeline[0].title, 'Status changed')

  /** Detect the lead creation event. @param {object} item @returns {boolean} */
  function hasCreatedEvent(item) { return item.title === 'Lead created' }
  /** Detect assignment activity for the selected lead. @param {object} item @returns {boolean} */
  function hasAssignmentEvent(item) { return item.type === 'assignment' }
  /** Detect a comment event for the selected lead. @param {object} item @returns {boolean} */
  function hasCommentEvent(item) { return item.type === 'comment' }
  /** Detect a follow-up event for the selected lead. @param {object} item @returns {boolean} */
  function hasFollowupEvent(item) { return item.type === 'follow-up' }
})

/** Verify deletion removes every dependent session collection without changing unrelated fixtures. */
test('All Leads delete cleanup removes related references and preserves unrelated records', function testLeadDeleteConsistency() {
  const removed = removeLeadReferences({ leads, comments, assignments, followups, transfers: [{ leadId: targetLead.leadId }, { leadId: leads[1].leadId }], activity: [{ leadId: targetLead.leadId }] }, targetLead.leadId)
  assert.ok(removed.leads.every(isOtherLead))
  assert.ok(removed.comments.every(isOtherLead))
  assert.ok(removed.assignments.every(isOtherLead))
  assert.ok(removed.followups.every(isOtherLead))
  assert.equal(removed.transfers.length, 1)
  assert.equal(removed.activity.length, 0)
  assert.equal(removed.leads.length, leads.length - 1)

  /** Keep a record if it does not refer to the deleted lead. @param {object} record @returns {boolean} */
  function isOtherLead(record) { return record.leadId !== targetLead.leadId }
})

/** Verify coordinator assignment and reassignment accept only active Telecaller/Counsellor destinations. */
test('Phase 7 assignment and reassignment validate actor, target roles, and stable history', function testLeadAssignment() {
  const telecaller = findUserByRole('Telecaller')
  const counsellor = findUserByRole('Counsellor')
  const assignment = createLeadAssignment({ lead: targetLead, actor, assignee: counsellor, users, assignments, now: new Date(2026, 11, 17, 15, 5) })
  assert.equal(assignment.assignedFromUserId, targetLead.assignedSalespersonId)
  assert.equal(assignment.assignedToUserId, counsellor.userId)
  assert.equal(assignment.assignedByUserId, actor.userId)
  assert.match(assignment.assignmentTime, /^\d{2}:\d{2}$/)
  assert.throws(() => createLeadAssignment({ lead: targetLead, actor: counsellor, assignee: telecaller, users, assignments }), /Only an active Center Coordinator/)
  assert.throws(() => createLeadAssignment({ lead: targetLead, actor, assignee: users.find(isInactive), users, assignments }), /active Telecaller or Counsellor/)

  /** Find one staff fixture by role. @param {string} role @returns {object} */
  function findUserByRole(role) { return users.find(matchRole) ; function matchRole(user) { return user.role === role && user.active } }
  /** Locate the inactive staff fixture. @param {object} user @returns {boolean} */
  function isInactive(user) { return !user.active }
})

/** Verify the two supported role-based handoffs, stage updates, history fields, and duplicate prevention. */
test('Phase 7 transfers support Telecaller to Counsellor and Counsellor to Coordinator only', function testRoleTransfers() {
  const telecaller = findUser(targetLead.assignedSalespersonId)
  const counsellor = findUserByRole('Counsellor')
  const coordinator = actor
  const firstPlan = getLeadTransferPlan({ lead: targetLead, actor: telecaller, users, transfers: [] })
  assert.deepEqual(firstPlan, { sourceRole: 'Telecaller', destinationRole: 'Counsellor', previousStatus: targetLead.leadStatus, nextStatus: 'Walked-in' })
  const firstTransfer = createRoleBasedTransfer({ lead: targetLead, actor: telecaller, destinationUser: counsellor, users, transfers: [], plan: firstPlan, now: new Date(2026, 11, 17, 10, 10) })
  assert.equal(firstTransfer.lead.leadStatus, 'Walked-in')
  assert.equal(firstTransfer.transfer.previousStatus, targetLead.leadStatus)
  assert.equal(firstTransfer.transfer.newStatus, 'Walked-in')
  const secondPlan = getLeadTransferPlan({ lead: firstTransfer.lead, actor: counsellor, users, transfers: [firstTransfer.transfer] })
  assert.equal(secondPlan.destinationRole, 'Center Coordinator')
  assert.equal(secondPlan.nextStatus, 'Registration')
  const secondTransfer = createRoleBasedTransfer({ lead: firstTransfer.lead, actor: counsellor, destinationUser: coordinator, users, transfers: [firstTransfer.transfer], plan: secondPlan })
  assert.equal(secondTransfer.lead.leadStatus, 'Registration')
  assert.equal(getLeadTransferPlan({ lead: secondTransfer.lead, actor: coordinator, users, transfers: [firstTransfer.transfer, secondTransfer.transfer] }), null)
  assert.equal(getLeadTransferPlan({ lead: firstTransfer.lead, actor: telecaller, users, transfers: [firstTransfer.transfer] }), null)
  assert.throws(() => createRoleBasedTransfer({ lead: firstTransfer.lead, actor: counsellor, destinationUser: users.find(isInactive), users, transfers: [firstTransfer.transfer], plan: secondPlan }), /active Center Coordinator/)

  /** Find a user by stable identifier. @param {string} userId @returns {object} */
  function findUser(userId) { return users.find(matchesUser) ; function matchesUser(user) { return user.userId === userId } }
  /** Find an active user with the requested role. @param {string} role @returns {object} */
  function findUserByRole(role) { return users.find(matchesRole) ; function matchesRole(user) { return user.role === role && user.active } }
  /** Identify an inactive staff record. @param {object} user @returns {boolean} */
  function isInactive(user) { return !user.active }
})

/** Verify comments allow staff assigned to a lead and coordinators, but reject unrelated staff. */
test('Phase 7 comment authorization is role-aware and lead-specific', function testCommentPermissions() {
  const assignedTelecaller = findUser(targetLead.assignedSalespersonId)
  const unrelatedCounsellor = findUserByRole('Counsellor')
  assert.equal(canCommentOnLead({ actor: assignedTelecaller, lead: targetLead }), true)
  assert.equal(canCommentOnLead({ actor: unrelatedCounsellor, lead: targetLead }), false)
  assert.equal(canCommentOnLead({ actor, lead: targetLead }), true)

  /** Find a user by ID. @param {string} userId @returns {object} */
  function findUser(userId) { return users.find(matchesId) ; function matchesId(user) { return user.userId === userId } }
  /** Find an active staff member for a role. @param {string} role @returns {object} */
  function findUserByRole(role) { return users.find(matchesRole) ; function matchesRole(user) { return user.role === role && user.active } }
})

/** Verify initial and new audit entries contain stable IDs, actor IDs, prior/new values, and timestamps. */
test('Phase 7 audit history has complete fields and chronological timeline metadata', function testNormalizedHistory() {
  const initial = buildInitialLeadHistory({ leads, assignments, followups, comments })
  const statusEntry = createHistoryEntry({ history: initial, leadId: targetLead.leadId, actionType: 'status-change', previousValue: 'New / Initial', newValue: 'Follow-up', performedByUserId: actor.userId, now: new Date(2026, 11, 17, 12, 45) })
  assert.equal(statusEntry.previousValue, 'New Lead')
  for (const field of ['historyId', 'leadId', 'actionType', 'previousValue', 'newValue', 'performedByUserId', 'date', 'time', 'details']) assert.ok(Object.hasOwn(statusEntry, field))
  assert.equal(new Set(initial.map(getHistoryId)).size, initial.length)
  const timeline = buildLeadTimeline({ lead: targetLead, users, historyRecords: [...initial, statusEntry] })
  assert.equal(timeline[0].historyId, statusEntry.historyId)
  assert.equal(timeline[0].userRole, actor.role)

  /** Read the stable history ID for collection integrity. @param {object} record @returns {string} */
  function getHistoryId(record) { return record.historyId }
})

/** Verify assignment transfer rows retain source/recipient role metadata. */
test('Phase 7 transfer assignment records include active source, destination, and timestamp', function testTransferAssignmentHistory() {
  const telecaller = findUser(targetLead.assignedSalespersonId)
  const counsellor = findUserByRole('Counsellor')
  const assignment = createTransferAssignment({ lead: targetLead, actor: telecaller, recipient: counsellor, users, assignments, now: new Date(2026, 11, 17, 11, 35) })
  assert.equal(assignment.assignedFromUserId, telecaller.userId)
  assert.equal(assignment.assignedToUserId, counsellor.userId)
  assert.equal(assignment.assignedByUserId, telecaller.userId)
  assert.equal(assignment.assignmentTime, '11:35')

  /** Read a user record by ID. @param {string} userId @returns {object} */
  function findUser(userId) { return users.find(matchesId) ; function matchesId(user) { return user.userId === userId } }
  /** Find an active staff record by role. @param {string} role @returns {object} */
  function findUserByRole(role) { return users.find(matchesRole) ; function matchesRole(user) { return user.role === role && user.active } }
})

/** Verify reassignment moves pending/expired follow-ups but retains completed records and unrelated leads. */
test('Phase 7 reassignment keeps unfinished follow-up ownership consistent', function testFollowupOwnership() {
  const selected = followups.filter(isTargetFollowup)
  const updated = reassignOpenFollowups(selected, targetLead.leadId, actor.userId)
  for (const item of updated) {
    if (item.status === 'Completed') assert.equal(item.assignedUserId, findOriginalAssignee(item.followUpId))
    else assert.equal(item.assignedUserId, actor.userId)
  }

  /** Keep only schedules related to the target lead. @param {object} item @returns {boolean} */
  function isTargetFollowup(item) { return item.leadId === targetLead.leadId }
  /** Find an original fixture owner by its follow-up ID. @param {string} followUpId @returns {string} */
  function findOriginalAssignee(followUpId) { return followups.find(matchesId).assignedUserId ; function matchesId(item) { return item.followUpId === followUpId } }
})
