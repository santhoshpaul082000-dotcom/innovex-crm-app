import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leads, filterLeads } from '../src/utils/mockData.js'
import { displayLeadStatus, isNewLeadStatus } from '../src/utils/leadStatus.js'
import { filterTelecallerRows } from '../src/features/telecaller/utils/telecallerData.js'

/** Verify the legacy persisted initial-stage label has one consistent user-facing name. */
test('legacy initial status displays and filters as New Lead without changing source records', function testLegacyStatusDisplay() {
  const legacyLead = leads.find(isLegacyLead)
  assert.ok(legacyLead)
  assert.equal(displayLeadStatus(legacyLead.leadStatus), 'New Lead')
  assert.equal(displayLeadStatus('New Lead'), 'New Lead')
  assert.equal(isNewLeadStatus(legacyLead.leadStatus), true)
  assert.equal(filterLeads({ status: 'New Lead' }).some(matchesLegacyLead), true)
  assert.equal(legacyLead.leadStatus, 'New / Initial')

  const filtered = filterTelecallerRows([{ lead: legacyLead, user: { userId: legacyLead.assignedSalespersonId }, status: legacyLead.leadStatus }], { status: 'New Lead' })
  assert.equal(filtered.length, 1)

  /** Identify source data entries stored using the pre-Phase-10 name. @param {object} lead @returns {boolean} */
  function isLegacyLead(lead) { return lead.leadStatus === 'New / Initial' }
  /** Check whether the displayed filter includes this exact legacy record. @param {object} lead @returns {boolean} */
  function matchesLegacyLead(lead) { return lead.leadId === legacyLead.leadId }
})
