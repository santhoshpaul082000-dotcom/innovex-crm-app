import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'
import { leads, users } from '../src/utils/mockData.js'

let viteServer
let AllLeadsPage
let AllLeadDetailsModal
let AllLeadEditModal
let AllLeadsDataProvider
let TransferLeadModal

/** Load All Leads JSX via Vite to render real server-side page and modal markup. @returns {Promise<void>} */
before(async function loadAllLeadComponents() {
  viteServer = await createServer({ configFile: 'vite.config.js', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  ;({ default: AllLeadsPage } = await viteServer.ssrLoadModule('/src/features/allLeads/pages/AllLeadsPage.jsx'))
  ;({ default: AllLeadDetailsModal } = await viteServer.ssrLoadModule('/src/features/allLeads/components/AllLeadDetailsModal.jsx'))
  ;({ default: AllLeadEditModal } = await viteServer.ssrLoadModule('/src/features/allLeads/components/AllLeadEditModal.jsx'))
  ;({ AllLeadsDataProvider } = await viteServer.ssrLoadModule('/src/features/allLeads/AllLeadsDataContext.jsx'))
  ;({ default: TransferLeadModal } = await viteServer.ssrLoadModule('/src/features/telecaller/components/TransferLeadModal.jsx'))
})

/** Close Vite's JSX transformer after All Leads component markup tests finish. @returns {Promise<void>} */
after(async function closeAllLeadServer() { await viteServer?.close() })

/** Provide a no-operation handler to server-rendered controls. @returns {void} */
function noAction() {}

/** Render a React element to static markup. @param {object} element @returns {string} */
function render(element) { return renderToStaticMarkup(element) }

/** Verify the All Leads route shows the complete columns, filters, action slots, and responsive table shell. */
test('All Leads page renders complete lead table and filters', function testAllLeadsPage() {
  const markup = render(createElement(MemoryRouter, null, createElement(AllLeadsDataProvider, null, createElement(AllLeadsPage))))
  for (const label of ['All Leads', 'Lead ID', 'Name', 'Phone', 'Email', 'Source', 'Status', 'Priority', 'Created Date', 'Follow-up Date', 'Actions', 'Transfer']) assert.ok(markup.includes(label), `Expected All Leads markup to include ${label}`)
  assert.doesNotMatch(markup, /<th[^>]*>Assigned Salesperson<\/th>/)
  assert.match(markup, /Filter by status/)
  assert.match(markup, /Filter by source/)
  assert.match(markup, /Filter by priority/)
  assert.match(markup, /Filter by salesperson/)
  assert.ok(markup.includes(`Showing 1-8 of ${leads.length}`))
  assert.match(markup, /Acting staff/)
  assert.match(markup, /Tara Nair/)
})

/** Verify lead detail UI includes timeline, pipeline, role-aware comments, and quick action elements. */
test('All Leads detail modal renders comments, pipeline, activity, and quick actions', function testAllLeadDetails() {
  const lead = leads[0]
  const markup = render(createElement(AllLeadDetailsModal, { lead, user: users[0], comments: [{ commentId: 'C-test', authorName: 'Tara Nair', authorRole: 'Center Coordinator', commentText: 'Followed up.', createdDate: '2026-12-17', createdTime: '14:00' }], timeline: [{ eventId: 'EV-test', title: 'Status changed', details: 'New / Initial to Follow-up', userName: 'Tara Nair', eventDate: '2026-12-17', eventTime: '14:00' }], permissions: { addComment: true, canEdit: true }, onClose: noAction, onEdit: noAction, onAddComment: noAction }))
  assert.match(markup, /Pipeline progress/)
  assert.match(markup, /Comments/)
  assert.match(markup, /Center Coordinator/)
  assert.match(markup, /Recent activity/)
  assert.match(markup, /Add comment/)
  assert.match(markup, /Edit lead/)
  assert.match(markup, /Call/)
})

/** Verify unauthorized staff see sensitive edit fields disabled while permitted status control remains enabled. */
test('All Leads editor applies role field restrictions', function testAllLeadEditorPermissions() {
  const lead = leads[0]
  const permissions = { editAllFields: false, editSource: false, editAssignment: false, editStatus: true }
  const markup = render(createElement(AllLeadEditModal, { lead, leads, users, permissions, onClose: noAction, onSave: noAction }))
  assert.match(markup, /Lead source<select disabled=""/)
  assert.match(markup, /Assigned salesperson<select disabled=""/)
  assert.match(markup, /Status<select class=/)
})

/** Verify the shared transfer dialog supports the Counsellor to Coordinator Registration handoff. */
test('transfer confirmation shows the role-specific destination and resulting Registration status', function testCoordinatorHandoffModal() {
  const coordinator = users.find(isCoordinator)
  const markup = render(createElement(TransferLeadModal, { lead: { ...leads[0], leadStatus: 'Walked-in' }, recipients: [coordinator], destinationRole: 'Center Coordinator', nextStatus: 'Registration', error: '', onClose: noAction, onConfirm: noAction }))
  assert.match(markup, /Transfer lead to Center Coordinator/)
  assert.match(markup, /Receiving Center Coordinator/)
  assert.match(markup, /Registration/)

  /** Locate the active Center Coordinator fixture. @param {object} user @returns {boolean} */
  function isCoordinator(user) { return user.role === 'Center Coordinator' && user.active }
})
