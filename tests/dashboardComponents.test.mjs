import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'
import { dashboard, followups, leads, users } from '../src/utils/mockData.js'
import { filterCallActivity, getDashboardFollowups, getLeadFunnel } from '../src/features/dashboard/utils/dashboardData.js'

let viteServer
let CallActivityChart
let DateRangeFilter
let EditFollowupModal
let FollowupTable
let LeadConversionFunnel
let LeadDetailsModal
let TableActions

/** Load JSX modules through Vite's SSR transform for DOM-free rendered-markup checks. @returns {Promise<void>} */
before(async function loadDashboardComponents() {
  viteServer = await createServer({ configFile: 'vite.config.js', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  ;({ default: CallActivityChart } = await viteServer.ssrLoadModule('/src/features/dashboard/components/CallActivityChart.jsx'))
  ;({ default: DateRangeFilter } = await viteServer.ssrLoadModule('/src/features/dashboard/components/DateRangeFilter.jsx'))
  ;({ default: EditFollowupModal } = await viteServer.ssrLoadModule('/src/features/dashboard/components/EditFollowupModal.jsx'))
  ;({ default: FollowupTable } = await viteServer.ssrLoadModule('/src/features/dashboard/components/FollowupTable.jsx'))
  ;({ default: LeadConversionFunnel } = await viteServer.ssrLoadModule('/src/features/dashboard/components/LeadConversionFunnel.jsx'))
  ;({ default: LeadDetailsModal } = await viteServer.ssrLoadModule('/src/features/dashboard/components/LeadDetailsModal.jsx'))
  ;({ default: TableActions } = await viteServer.ssrLoadModule('/src/features/dashboard/components/TableActions.jsx'))
})

/** Close the Vite SSR transformer after all rendered-markup checks complete. @returns {Promise<void>} */
after(async function closeViteServer() {
  await viteServer?.close()
})

/** Provide an inert callback when rendering action controls for server-side UI checks. @returns {void} */
function ignoreAction() {}

/** Render a React dashboard component to HTML for markup and accessibility assertions. @param {object} component @returns {string} */
function render(component) {
  return renderToStaticMarkup(component)
}

/** Prepare representative joined rows for both follow-up dashboard sections. @returns {object} */
function getSampleRows() {
  return getDashboardFollowups(followups, leads, users, '2026-12-17', { from: '2026-12-01', to: '2026-12-17' })
}

/** Verify follow-up tables render priority labels, call links, and action controls without staff columns. */
test('follow-up tables render accessible row actions without assigned salesperson columns', function testFollowupTableMarkup() {
  const groups = getSampleRows()
  const todayMarkup = render(createElement(FollowupTable, { title: "Today's Follow-ups", type: 'today', rows: groups.today, onView: ignoreAction, onEdit: ignoreAction }))
  const expiredMarkup = render(createElement(FollowupTable, { title: 'Expired Follow-ups', type: 'expired', rows: groups.expired, onView: ignoreAction, onEdit: ignoreAction }))
  assert.match(todayMarkup, /Today&#x27;s Follow-ups/)
  assert.doesNotMatch(todayMarkup, /Assigned Salesperson/)
  assert.match(todayMarkup, /aria-label="View /)
  assert.match(todayMarkup, /aria-label="Edit follow-up for /)
  assert.match(todayMarkup, /href="tel:\+91/)
  assert.match(todayMarkup, /overflow-x-auto/)
  assert.doesNotMatch(expiredMarkup, /Assigned Salesperson/)
  assert.match(expiredMarkup, /data-overdue="true"/)
  assert.match(expiredMarkup, /bg-rose-100\/80/)
  assert.match(expiredMarkup, /Follow-up Date/)
})

/** Verify view and edit action buttons pass the selected row to their matching handlers. */
test('table action handlers open the matching lead and follow-up dialogs', function testTableActionCallbacks() {
  const row = getSampleRows().today[0]
  let viewedRow = null
  let editedRow = null
  /** Capture the row passed to the view action. @param {object} selectedRow @returns {void} */
  function captureView(selectedRow) { viewedRow = selectedRow }
  /** Capture the row passed to the edit action. @param {object} selectedRow @returns {void} */
  function captureEdit(selectedRow) { editedRow = selectedRow }
  const actions = TableActions({ row, onView: captureView, onEdit: captureEdit })
  actions.props.children[0].props.onClick()
  actions.props.children[1].props.onClick()
  assert.equal(viewedRow, row)
  assert.equal(editedRow, row)
})

/** Verify view/edit dialogs render lead details and editable fields for selected sample data. */
test('view and edit dialogs render the selected lead and follow-up form', function testFollowupModalMarkup() {
  const row = getSampleRows().today[0]
  const related = getSampleRows().all.filter(isRelatedFollowup)
  const detailsMarkup = render(createElement(LeadDetailsModal, { lead: row.lead, user: row.user, followups: related, onClose: ignoreAction }))
  const editMarkup = render(createElement(EditFollowupModal, { key: row.followUpId, row, users, onClose: ignoreAction, onSave: ignoreAction }))
  assert.match(detailsMarkup, /Lead details/)
  assert.match(detailsMarkup, new RegExp(row.lead.fullName))
  assert.match(detailsMarkup, /Follow-up history/)
  assert.match(editMarkup, /Edit follow-up/)
  assert.match(editMarkup, /Follow-up date/)
  assert.match(editMarkup, /Assigned salesperson/)
  assert.match(editMarkup, /Save changes/)

  /** Match a follow-up history record to the selected lead in this test. @param {object} item @returns {boolean} */
  function isRelatedFollowup(item) { return item.leadId === row.leadId }
})

/** Verify call chart, range form, funnel labels, and selected-date totals render from mock data. */
test('dashboard graph, funnel, and date-range controls render meaningful mock values', function testDashboardVisualsMarkup() {
  const range = { from: '2026-12-11', to: '2026-12-17' }
  const activity = filterCallActivity(dashboard.callActivity, range)
  const selectedLeads = leads.filter(isSelectedLead)
  const funnel = getLeadFunnel(selectedLeads, leads, dashboard.leadConversionFunnel)
  const chartMarkup = render(createElement(CallActivityChart, { activity }))
  const funnelMarkup = render(createElement(LeadConversionFunnel, { stages: funnel }))
  const rangeMarkup = render(createElement(DateRangeFilter, { value: range, onApply: ignoreAction, onReset: ignoreAction }))
  assert.match(chartMarkup, /Inbound calls/)
  assert.match(chartMarkup, /Outbound calls/)
  assert.match(chartMarkup, /Follow-up calls/)
  assert.match(chartMarkup, /aria-label="Grouped bar chart/)
  assert.match(chartMarkup, /min-w-\[560px\]/)
  assert.match(funnelMarkup, /Walked-in/)
  assert.match(funnelMarkup, /Registration/)
  assert.match(funnelMarkup, /Closed/)
  assert.match(rangeMarkup, /From date/)
  assert.match(rangeMarkup, /Apply filter/)
  assert.match(rangeMarkup, /Reset/)
  assert.match(rangeMarkup, /sm:flex/)

  /** Keep a lead created within this rendered dashboard range. @param {object} lead @returns {boolean} */
  function isSelectedLead(lead) { return lead.createdDate >= range.from && lead.createdDate <= range.to }
})

/** Verify tables and chart present helpful messages when a selected date range has no records. */
test('dashboard tables and charts render helpful empty states', function testDashboardEmptyStates() {
  const todayMarkup = render(createElement(FollowupTable, { title: "Today's Follow-ups", type: 'today', rows: [], onView: ignoreAction, onEdit: ignoreAction }))
  const chartMarkup = render(createElement(CallActivityChart, { activity: [] }))
  const funnelMarkup = render(createElement(LeadConversionFunnel, { stages: [] }))
  assert.match(todayMarkup, /No follow-ups scheduled for today/)
  assert.match(chartMarkup, /No call activity is available/)
  assert.match(funnelMarkup, /No leads were created/)
})
