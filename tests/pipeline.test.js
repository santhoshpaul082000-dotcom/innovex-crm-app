import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leads, users } from '../src/utils/mockData.js'
import { filterPipelineLeads, getPipelineMovePlan, groupPipelineLeads, PIPELINE_STAGES } from '../src/features/pipeline/utils/pipelineData.js'

/** Verify all records group into the five user-facing stages while legacy initial values remain supported. */
test('Pipeline groups lead records in workflow order without rewriting legacy statuses', function testPipelineStages() {
  const groups = groupPipelineLeads(leads)
  assert.deepEqual(groups.map(getStatus), PIPELINE_STAGES)
  assert.equal(groups.reduce(countRows, 0), leads.length)
  const legacy = leads.find(isLegacyLead)
  assert.ok(groups[0].leads.some(matchesLegacyLead))
  assert.equal(legacy.leadStatus, 'New / Initial')
  /** Read a stage key from a grouped record. @param {object} group @returns {string} */
  function getStatus(group) { return group.status }
  /** Sum the number of lead records across all stages. @param {number} total @param {object} group @returns {number} */
  function countRows(total, group) { return total + group.leads.length }
  /** Find an existing legacy initial-stage fixture. @param {object} lead @returns {boolean} */
  function isLegacyLead(lead) { return lead.leadStatus === 'New / Initial' }
  /** Identify that same fixture by stable ID. @param {object} lead @returns {boolean} */
  function matchesLegacyLead(lead) { return lead.leadId === legacy.leadId }
})

/** Verify search and filters compose and leave original lead ordering/data unchanged. */
test('Pipeline filters search, priority, and source without mutating mock records', function testPipelineFilters() {
  const lead = leads[0]
  const results = filterPipelineLeads(leads, { query: lead.fullName, priority: lead.priority, source: lead.leadSource })
  assert.equal(results.length, 1)
  assert.equal(results[0].leadId, lead.leadId)
  assert.equal(leads[0].leadId, lead.leadId)
})

/** Verify simple moves, role handoffs, and Coordinator closure use each existing workflow's permission boundary. */
test('Pipeline move plans apply role-based status, transfer, and closure rules', function testPipelinePermissions() {
  const telecaller = users.find(findTelecaller)
  const counselor = users.find(findCounselor)
  const coordinator = users.find(findCoordinator)
  const telecallerLead = { ...leads.find(matchesTelecallerLead), leadStatus: 'New / Initial' }
  const counselorLead = { ...telecallerLead, leadId: 'L-PIPELINE-COUNSELOR', assignedSalespersonId: counselor.userId, leadStatus: 'Walked-in' }
  const registrationLead = { ...telecallerLead, leadId: 'L-PIPELINE-REG', assignedSalespersonId: coordinator.userId, leadStatus: 'Registration' }
  assert.equal(getPipelineMovePlan({ lead: telecallerLead, nextStatus: 'Follow-up', actor: telecaller, users })?.kind, 'status')
  assert.equal(getPipelineMovePlan({ lead: telecallerLead, nextStatus: 'Walked-in', actor: telecaller, users })?.kind, 'transfer')
  assert.equal(getPipelineMovePlan({ lead: counselorLead, nextStatus: 'Registration', actor: counselor, users })?.kind, 'transfer')
  assert.equal(getPipelineMovePlan({ lead: registrationLead, nextStatus: 'Closed', actor: coordinator, users })?.kind, 'close')
  assert.equal(getPipelineMovePlan({ lead: telecallerLead, nextStatus: 'Closed', actor: telecaller, users }), null)
  assert.equal(getPipelineMovePlan({ lead: telecallerLead, nextStatus: 'Walked-in', actor: coordinator, users }), null)
  /** Find an active Telecaller fixture. @param {object} user @returns {boolean} */
  function findTelecaller(user) { return user.active && user.role === 'Telecaller' }
  /** Find an active Counsellor fixture. @param {object} user @returns {boolean} */
  function findCounselor(user) { return user.active && user.role === 'Counsellor' }
  /** Find an active Center Coordinator fixture. @param {object} user @returns {boolean} */
  function findCoordinator(user) { return user.active && user.role === 'Center Coordinator' }
  /** Locate a lead currently assigned to the first active Telecaller. @param {object} lead @returns {boolean} */
  function matchesTelecallerLead(lead) { return lead.assignedSalespersonId === telecaller.userId }
})
