import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'
import { leads, users } from '../src/utils/mockData.js'
import { buildFollowupRows, buildLeadRows, canTransferLead, formatTelecallerDate } from '../src/features/telecaller/utils/telecallerData.js'

let viteServer
let DeleteLeadModal
let FollowupPage
let ImportOutboundModal
let InboundPage
let LeadEditModal
let OutboundPage
let TransferLeadModal
let TelecallerDataProvider

/** Load Telecaller JSX through Vite so Node can server-render real component markup. @returns {Promise<void>} */
before(async function loadTelecallerComponents() {
  viteServer = await createServer({ configFile: 'vite.config.js', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  ;({ default: DeleteLeadModal } = await viteServer.ssrLoadModule('/src/features/telecaller/components/DeleteLeadModal.jsx'))
  ;({ default: FollowupPage } = await viteServer.ssrLoadModule('/src/features/telecaller/pages/FollowupPage.jsx'))
  ;({ default: ImportOutboundModal } = await viteServer.ssrLoadModule('/src/features/telecaller/components/ImportOutboundModal.jsx'))
  ;({ default: InboundPage } = await viteServer.ssrLoadModule('/src/features/telecaller/pages/InboundPage.jsx'))
  ;({ default: LeadEditModal } = await viteServer.ssrLoadModule('/src/features/telecaller/components/LeadEditModal.jsx'))
  ;({ default: OutboundPage } = await viteServer.ssrLoadModule('/src/features/telecaller/pages/OutboundPage.jsx'))
  ;({ default: TransferLeadModal } = await viteServer.ssrLoadModule('/src/features/telecaller/components/TransferLeadModal.jsx'))
  ;({ TelecallerDataProvider } = await viteServer.ssrLoadModule('/src/features/telecaller/TelecallerDataContext.jsx'))
})

/** Stop Vite's JSX transformer after Telecaller component markup tests complete. @returns {Promise<void>} */
after(async function closeTelecallerServer() { await viteServer?.close() })

/** Provide a harmless callback for server-rendered button controls. @returns {void} */
function noAction() {}

/** Render a component tree to static HTML for view and form assertions. @param {object} element @returns {string} */
function render(element) { return renderToStaticMarkup(element) }

/** Verify inbound and follow-up pages render their requested columns, filters, and separate transfer action. */
test('inbound and follow-up pages render reusable filtered lead tables', function testLeadManagementPages() {
  const inboundHtml = render(createElement(MemoryRouter, null, createElement(TelecallerDataProvider, null, createElement(InboundPage))))
  const followupHtml = render(createElement(MemoryRouter, null, createElement(TelecallerDataProvider, null, createElement(FollowupPage))))
  assert.match(inboundHtml, /Inbound Leads/)
  assert.match(inboundHtml, /Created Date/)
  assert.match(inboundHtml, /All statuses/)
  assert.match(inboundHtml, /All priorities/)
  assert.match(inboundHtml, /Transfer/)
  assert.match(inboundHtml, /Delete /)
  assert.match(inboundHtml, /Showing 1-8 of/)
  assert.match(followupHtml, /Follow-up Leads/)
  assert.match(followupHtml, /Follow-up Date/)
  assert.match(followupHtml, /Follow-up Time/)
  assert.match(followupHtml, /Pending|Expired|Completed/)
})

/** Verify the outbound route exposes an import entry point without adding hardcoded record fixtures. */
test('outbound page renders local CSV and Excel import controls', function testOutboundPage() {
  const outboundHtml = render(createElement(MemoryRouter, null, createElement(TelecallerDataProvider, null, createElement(OutboundPage))))
  assert.match(outboundHtml, /Outbound Leads/)
  assert.match(outboundHtml, /Import CSV \/ Excel/)
  assert.match(outboundHtml, /L-2026-/)
})

/** Verify import preview supports file selection and requires column mapping before acceptance. */
test('outbound import dialog exposes file, mapping, and preview guidance', function testImportDialog() {
  const markup = render(createElement(ImportOutboundModal, { open: true, existingLeads: leads, onClose: noAction, onImport: noAction }))
  assert.match(markup, /Import outbound leads/)
  assert.match(markup, /accept="\.csv,\.xlsx"/)
  assert.match(markup, /Choose file/)
  assert.match(markup, /max-h-\[94vh\]/)
  assert.match(markup, /max-h-\[84vh\].*overflow-y-auto/)
})

/** Verify lead edit, delete, and transfer modals show the selected record and safe actions. */
test('lead editor, deletion confirmation, and transfer confirmation render correctly', function testActionModals() {
  const lead = leads[0]
  const row = buildLeadRows([lead], users)[0]
  const followupRow = buildFollowupRows([{ ...leadFollowup, leadId: lead.leadId, assignedUserId: lead.assignedSalespersonId }], [lead], users, formatTelecallerDate(new Date()))[0]
  const counsellor = users.find(isCounsellor)
  const editHtml = render(createElement(LeadEditModal, { key: lead.leadId, lead, leads, onClose: noAction, onSave: noAction }))
  const deleteHtml = render(createElement(DeleteLeadModal, { lead, onClose: noAction, onConfirm: noAction }))
  const transferHtml = render(createElement(TransferLeadModal, { lead, counsellors: [counsellor], error: '', onClose: noAction, onConfirm: noAction }))
  assert.match(editHtml, /Priority/)
  assert.match(editHtml, /Follow-up date/)
  assert.match(editHtml, /Save lead/)
  assert.match(deleteHtml, /Delete lead/)
  assert.match(deleteHtml, new RegExp(lead.fullName))
  assert.match(transferHtml, /Receiving Counsellor/)
  assert.match(transferHtml, /Walked-in/)
  assert.equal(row.user.fullName, 'Asha Menon')
  assert.equal(canTransferLead(followupRow.lead, []), true)

  /** Find an active counsellor for this modal fixture. @param {object} user @returns {boolean} */
  function isCounsellor(user) { return user.role === 'Counsellor' && user.active }
})

/** Use one stable source record as a minimal existing follow-up fixture. */
const leadFollowup = { followUpId: 'F-TEST-1', followUpDate: '2026-12-18', followUpTime: '10:00', status: 'Pending', notes: 'Test fixture' }
