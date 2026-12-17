import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assignments, comments, followups, leads, users } from '../src/utils/mockData.js'
import { buildAllLeadRows, buildLeadTimeline, createLeadActivity, createLeadComment, getAllowedLeadStatuses, getLeadPermissions, removeLeadReferences, sortLeadComments } from '../src/features/allLeads/utils/leadManagement.js'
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
  assert.equal(counsellorPermissions.editStatus, true)
  assert.equal(counsellorPermissions.editAssignment, false)
  assert.equal(counsellorPermissions.transferLead, false)
  assert.equal(coordinatorPermissions.editAllFields, true)
  assert.equal(coordinatorPermissions.deleteLead, true)
  assert.deepEqual(getAllowedLeadStatuses('Counsellor'), ['Walked-in', 'Registration', 'Closed'])
  assert.deepEqual(getAllowedLeadStatuses('Telecaller'), ['New / Initial', 'Follow-up'])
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
