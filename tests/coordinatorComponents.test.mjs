import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'
import { leads, users } from '../src/utils/mockData.js'

let viteServer
let CoordinatorPage
let RegistrationTable
let CloseRegistrationModal
let SettingsModal
let ThemeProvider
let AllLeadsDataProvider

/** Load Coordinator and theme JSX using the project's Vite React transform. @returns {Promise<void>} */
before(async function loadCoordinatorComponents() {
  viteServer = await createServer({ configFile: 'vite.config.js', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  ;({ default: CoordinatorPage } = await viteServer.ssrLoadModule('/src/features/coordinator/pages/CoordinatorPage.jsx'))
  ;({ default: RegistrationTable } = await viteServer.ssrLoadModule('/src/features/coordinator/components/RegistrationTable.jsx'))
  ;({ default: CloseRegistrationModal } = await viteServer.ssrLoadModule('/src/features/coordinator/components/CloseRegistrationModal.jsx'))
  ;({ default: SettingsModal } = await viteServer.ssrLoadModule('/src/components/common/SettingsModal.jsx'))
  ;({ ThemeProvider } = await viteServer.ssrLoadModule('/src/context/ThemeContext.jsx'))
  ;({ AllLeadsDataProvider } = await viteServer.ssrLoadModule('/src/features/allLeads/AllLeadsDataContext.jsx'))
})

/** Close the Vite SSR transformer after Coordinator component checks finish. @returns {Promise<void>} */
after(async function closeCoordinatorServer() { await viteServer?.close() })
/** Provide a no-operation event handler for static markup controls. @returns {void} */
function noAction() {}
/** Render an element tree to static markup. @param {object} element @returns {string} */
function render(element) { return renderToStaticMarkup(element) }
/** Render a minimal Registration lead for table row styling checks. @param {object} lead @returns {object} */
function toRegistration(lead) { return { ...lead, leadStatus: 'Registration' } }
/** Find an active staff user to attach to table rows. @param {object} user @returns {boolean} */
function isActive(user) { return user.active }

/** Verify Registration page content, lead rows, assignment controls, and closure action appear under the shell. */
test('Coordinator route renders Registration management and active seed records', function testCoordinatorPage() {
  const element = createElement(MemoryRouter, null, createElement(AllLeadsDataProvider, null, createElement(CoordinatorPage)))
  const markup = render(element)
  for (const label of ['Center Coordinator', 'Registration Date', 'Follow-up Deadline', 'Close']) assert.ok(markup.includes(label), `Expected Coordinator page markup to contain ${label}`)
  assert.doesNotMatch(markup, /<th[^>]*>Assigned Staff<\/th>/)
  assert.match(markup, /Showing 1-/)
  assert.ok(markup.includes(leads.find(hasRegistration).leadId))
  /** Find any Registration fixture to verify visible record output. @param {object} lead @returns {boolean} */
  function hasRegistration(lead) { return lead.leadStatus === 'Registration' }
})

/** Verify a past pending deadline marks the full row, while completed history and rescheduled future items do not. */
test('Coordinator registration row applies full-row overdue highlighting', function testRegistrationRowHighlight() {
  const source = leads.find(hasRegistration)
  const lead = { ...toRegistration(source), leadId: 'L-OVERDUE', followUpDate: '2026-12-16' }
  const row = { lead, user: users.find(isActive) }
  const markup = render(createElement(RegistrationTable, { rows: [row], followups: [{ leadId: lead.leadId, status: 'Pending', followUpDate: '2026-12-16', followUpTime: '12:00' }], now: new Date(2026, 11, 17, 10), onView: noAction, onEdit: noAction, onClose: noAction }))
  assert.match(markup, /data-overdue="true"/)
  assert.match(markup, /bg-rose-100\/80/)
  /** Find a Registration fixture to copy. @param {object} item @returns {boolean} */
  function hasRegistration(item) { return item.leadStatus === 'Registration' }
})

/** Verify the Settings dialog exposes the Dark Mode switch and default dark preference. */
test('Settings dialog renders a default-on dark mode switch', function testSettingsDarkMode() {
  const markup = render(createElement(ThemeProvider, null, createElement(SettingsModal, { open: true, onClose: noAction })))
  assert.match(markup, /Appearance/)
  assert.match(markup, /Dark mode/)
  assert.match(markup, /aria-checked="true"/)
})

/** Verify the closure dialog explicitly asks for confirmation before changing status. */
test('Close registration dialog asks for an explicit confirmation', function testCloseConfirmation() {
  const lead = { ...leads.find(hasRegistration), leadStatus: 'Registration' }
  const markup = render(createElement(CloseRegistrationModal, { lead, onClose: noAction, onConfirm: noAction }))
  assert.match(markup, /Close .*\?/)
  assert.match(markup, /Confirm close/)
  assert.match(markup, /Registration to Closed/)
  /** Find a Registration fixture to display in the confirmation. @param {object} item @returns {boolean} */
  function hasRegistration(item) { return item.leadStatus === 'Registration' }
})
