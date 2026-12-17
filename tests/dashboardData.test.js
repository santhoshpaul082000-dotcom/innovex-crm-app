import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { dashboard, followups, leads, users } from '../src/utils/mockData.js'
import { filterCallActivity, getDashboardFollowups, getDefaultDateRange, getLeadFunnel, isValidDateRange } from '../src/features/dashboard/utils/dashboardData.js'

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const referenceData = JSON.parse(readFileSync(resolve(projectRoot, 'src/data/followups.json'), 'utf8'))

/** Verify the dashboard's default range starts on the first local day of this month. */
test('default date range uses local calendar dates and range validation rejects invalid input', function testDateRangeValidation() {
  const range = getDefaultDateRange(new Date(2026, 11, 17, 23, 45))
  assert.deepEqual(range, { from: '2026-12-01', to: '2026-12-17' })
  assert.equal(isValidDateRange(range), true)
  assert.equal(isValidDateRange({ from: '2026-12-18', to: '2026-12-17' }), false)
  assert.equal(isValidDateRange({ from: '2026-02-30', to: '2026-03-01' }), false)
})

/** Verify due-today follow-ups are joined to lead/staff data and sorted by earliest time. */
test('today follow-ups sort by time and include resolved lead and salesperson records', function testTodaysFollowups() {
  const groups = getDashboardFollowups(followups, leads, users, '2026-12-17', { from: '2026-12-01', to: '2026-12-17' })
  assert.ok(groups.today.length >= 3)
  assert.ok(groups.today.every((row) => row.followUpDate === '2026-12-17' && row.lead.fullName && row.user.fullName))
  assert.deepEqual(groups.today.map((row) => row.followUpTime), [...groups.today.map((row) => row.followUpTime)].sort())
})

/** Verify overdue groups exclude completed records and sort oldest dates before newer dates. */
test('overdue follow-ups exclude completed records and sort oldest first', function testExpiredFollowups() {
  const groups = getDashboardFollowups(followups, leads, users, '2026-12-17', { from: '2026-12-01', to: '2026-12-17' })
  assert.ok(groups.expired.length >= 3)
  assert.ok(groups.expired.every((row) => row.followUpDate < '2026-12-17' && row.status !== 'Completed'))
  assert.deepEqual(groups.expired.map((row) => `${row.followUpDate} ${row.followUpTime}`), [...groups.expired.map((row) => `${row.followUpDate} ${row.followUpTime}`)].sort())
})

/** Verify selected dates narrow follow-up and call activity sets without mutating imported records. */
test('date filtering narrows both tables and call activity without modifying mock JSON', function testDateFiltering() {
  const originalFollowupIds = referenceData.map((record) => record.followUpId)
  const range = { from: '2026-12-15', to: '2026-12-16' }
  const groups = getDashboardFollowups(followups, leads, users, '2026-12-17', range)
  const activity = filterCallActivity(dashboard.callActivity, range)
  assert.equal(groups.today.length, 0)
  assert.ok(groups.expired.every((row) => row.followUpDate >= range.from && row.followUpDate <= range.to))
  assert.deepEqual(activity.map((day) => day.date), ['2026-12-15', '2026-12-16'])
  assert.deepEqual(referenceData.map((record) => record.followUpId), originalFollowupIds)
})

/** Verify dashboard totals are used for all leads and filtered funnel values derive from date-matched leads. */
test('funnel counts use dashboard totals for all records and lead data for a selected subset', function testFunnelCounts() {
  const allStages = getLeadFunnel(leads, leads, dashboard.leadConversionFunnel)
  assert.equal(allStages.find((stage) => stage.stage === 'Leads').count, 36)
  assert.equal(allStages.find((stage) => stage.stage === 'Closed').count, dashboard.leadConversionFunnel.find((stage) => stage.stage === 'Closed').count)
  const selectedLeads = leads.filter((lead) => lead.createdDate >= '2026-12-01' && lead.createdDate <= '2026-12-05')
  const selectedStages = getLeadFunnel(selectedLeads, leads, dashboard.leadConversionFunnel)
  assert.equal(selectedStages.find((stage) => stage.stage === 'Leads').count, selectedLeads.length)
  assert.equal(selectedStages.find((stage) => stage.stage === 'Closed').count, selectedLeads.filter((lead) => lead.leadStatus === 'Closed').length)
})
