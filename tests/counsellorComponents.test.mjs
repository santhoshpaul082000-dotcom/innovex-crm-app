import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'
import { leads, users } from '../src/utils/mockData.js'

let viteServer
let CounsellorPage
let CounsellingEditModal
let LeadTable
let AllLeadsDataProvider
let lead

/** Load Counsellor JSX and its provider through Vite's React transform. @returns {Promise<void>} */
before(async function loadCounsellorComponents() {
  viteServer = await createServer({ configFile: 'vite.config.js', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  ;({ default: CounsellorPage } = await viteServer.ssrLoadModule('/src/features/counsellor/pages/CounsellorPage.jsx'))
  ;({ default: CounsellingEditModal } = await viteServer.ssrLoadModule('/src/features/counsellor/components/CounsellingEditModal.jsx'))
  ;({ default: LeadTable } = await viteServer.ssrLoadModule('/src/features/telecaller/components/LeadTable.jsx'))
  ;({ AllLeadsDataProvider } = await viteServer.ssrLoadModule('/src/features/allLeads/AllLeadsDataContext.jsx'))
  lead = { ...leads[0], leadStatus: 'Walked-in', assignedSalespersonId: users.find(isCounsellor).userId }
})

/** Close the Vite transformer after Counsellor component checks finish. @returns {Promise<void>} */
after(async function closeCounsellorServer() { await viteServer?.close() })

/** Find an active Counsellor fixture for the form rendering check. @param {object} user @returns {boolean} */
function isCounsellor(user) { return user.role === 'Counsellor' && user.active }
/** Provide a no-operation handler to server-rendered controls. @returns {void} */
function noAction() {}
/** Render a React element to static HTML. @param {object} element @returns {string} */
function render(element) { return renderToStaticMarkup(element) }

/** Verify the route contains the Counsellor workflow table, filters, actor selector, and initial empty state. */
test('Counsellor dashboard renders workflow navigation and empty state', function testCounsellorDashboard() {
  const content = createElement(MemoryRouter, null, createElement(AllLeadsDataProvider, null, createElement(CounsellorPage)))
  const markup = render(content)
  for (const label of ['Counsellor Dashboard', 'Acting Counsellor']) assert.ok(markup.includes(label), `Expected Counsellor page to include ${label}`)
  assert.match(markup, /No matching leads/)
  assert.match(markup, /Filter by priority/)
  const lead = { ...leads[0], leadStatus: 'Walked-in', assignedSalespersonId: users.find(isCounsellor).userId, walkedInDate: '2026-12-17' }
  const rowMarkup = render(createElement(LeadTable, { mode: 'counsellor', rows: [{ lead, user: users.find(isCounsellor), status: lead.leadStatus, followup: null }], users, transferHistory: [], permissions: { canEdit: true, canDelete: false, hideDelete: true, canTransfer: true, canComment: true }, onView: noAction, onEdit: noAction, onComment: noAction, onTransfer: noAction }))
  for (const label of ['Lead ID', 'Interested Course', 'Walked-in Date', 'Transfer']) assert.ok(rowMarkup.includes(label), `Expected Counsellor table to include ${label}`)
  assert.doesNotMatch(rowMarkup, /Assigned Counsellor/)
})

/** Verify the counselling editor exposes allowed fields and excludes lead status/assignment controls. */
test('Counselling modal renders course, outcome, remarks, requirements, and follow-up fields', function testCounsellingEditor() {
  const markup = render(createElement(CounsellingEditModal, { lead, leads: [lead], onClose: noAction, onSave: noAction }))
  for (const label of ['Interested course or program', 'Student requirements', 'Counselling remarks', 'Outcome', 'Follow-up date', 'Follow-up time']) assert.ok(markup.includes(label))
  assert.doesNotMatch(markup, /Lead status|Assigned salesperson|Lead source/)
})
