import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let viteServer
let PipelinePage
let AllLeadsDataProvider

/** Load the Pipeline JSX through Vite for server-rendered responsive markup checks. @returns {Promise<void>} */
before(async function loadPipelinePage() {
  viteServer = await createServer({ configFile: 'vite.config.js', server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  ;({ default: PipelinePage } = await viteServer.ssrLoadModule('/src/features/pipeline/pages/PipelinePage.jsx'))
  ;({ AllLeadsDataProvider } = await viteServer.ssrLoadModule('/src/features/allLeads/AllLeadsDataContext.jsx'))
})

/** Close the Vite JSX transformer after the Pipeline markup test. @returns {Promise<void>} */
after(async function closePipelineServer() { await viteServer?.close() })

/** Verify the routed Pipeline renders each stage, lead cards, filters, actor selector, and drag support. */
test('Pipeline renders all Kanban stages and lead cards with responsive board controls', function testPipelineMarkup() {
  const markup = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(AllLeadsDataProvider, null, createElement(PipelinePage))))
  for (const stage of ['New Lead', 'Follow-up', 'Walked-in', 'Registration', 'Closed']) assert.ok(markup.includes(stage), `Expected Pipeline to display ${stage}`)
  assert.match(markup, /aria-label="Lead pipeline stages"/)
  assert.match(markup, /aria-label="Acting staff"/)
  assert.match(markup, /Search leads by name, phone, or lead ID/)
  assert.match(markup, /Filter by priority/)
  assert.match(markup, /Filter by source/)
  assert.match(markup, /draggable="true"/)
  assert.match(markup, /Move .* from/)
  assert.match(markup, /overflow-x-auto/)
})
