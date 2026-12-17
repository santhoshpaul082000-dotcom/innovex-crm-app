# Innovex CRM

Innovex CRM is a frontend-only React, Vite, and Tailwind CSS application. Start the development server with `npm run dev`; create a production build with `npm run build`.

## Error handling and logging

The root React `ErrorBoundary` provides a friendly recovery screen for rendering failures. Global JavaScript errors and unhandled promise rejections are collected by `src/utils/logger.js`. During development, reports are sent to a Vite-only middleware and appended to `logs/application.log`. The endpoint is registered only by Vite's `serve` command and is absent from production builds. Logging failures are best-effort and do not interrupt rendering.

A browser-only production app cannot append to a local `.log` file. In production the logger falls back to `console.error()` until a logging destination is configured. The development log is local and ignored by Git; do not send passwords, tokens, or authentication data in error messages or context.

The development log endpoint is `POST /__innovex-error-log` and is intended only for local Vite use.

## Mock data

Phase 3 sample records live in `src/data/*.json`, grouped by users, leads, comments, follow-ups, assignments, notifications, and dashboard summaries. Related foreign keys use stable IDs, and sample contact details use reserved `.example` email domains and fictional phone numbers. UI code can import JSON through `src/utils/mockData.js` for lookup, filtering, and lead history access. Run `npm test` to validate JSON syntax, IDs, references, date/time formats, and dashboard totals.

## Dashboard

The Dashboard route shows today's and overdue follow-ups, searchable lead details, phone links, and a local follow-up editor. Date filters update the call activity chart and lead conversion funnel from the existing Phase 3 mock records. Follow-up edits are kept in page state only and do not change the JSON fixtures or create a backend.

## Telecaller

The Telecaller routes provide inbound, outbound, and follow-up lead tables with search, filters, sorting, pagination, and view/edit/delete actions. Outbound records can be previewed and imported from local CSV or XLSX files after column mapping and validation; duplicate phone numbers are flagged. Lead edits, imported rows, and Counsellor transfers update frontend state only. Transfers set eligible leads to `Walked-in` and retain transfer history for the current app session. The source JSON fixtures remain unchanged and no Meta integration or backend is used.

Run `npm run test`, `npm run lint`, and `npm run build` to check the project.

## All Leads

The All Leads page reuses the shared lead table for global search, status/source/priority/assignee filters, sorting, pagination, and separate transfer actions. Its detail view shows pipeline progress, chronologically ordered comments, and recent lead activity. Edits, comments, assignments, follow-up schedule changes, transfers, and delete cleanup update frontend session state only; Phase 3 JSON stays unchanged. The demo uses a selectable mock staff identity to show role-gated controls. No authentication or server-side authorization is implemented.

## Assignment, transfer, comments, and history

Phase 7 adds an acting-staff selector to demonstrate role permissions on All Leads. Active Center Coordinators can assign/reassign leads to Telecallers or Counsellors; assigned Telecallers can transfer eligible leads to Counsellors (`Walked-in`), then assigned Counsellors can transfer them to Center Coordinators (`Registration`). Assigned staff and Coordinators can add timestamped comments. Audit history records actor IDs, action, previous/new values, date/time, and details in React state. No authentication, backend, or source JSON writes are used.

## Counsellor

The Counsellor route lists only Walked-in leads assigned to the selected active Counsellor. It reuses All Leads session state and shared lead table/details; the counselling editor records course interest, requirements, remarks, outcome, and optional follow-up scheduling. Comments, follow-up changes, and Counsellor-to-Coordinator transfers are recorded in session audit history; eligible transfers set status to Registration. Phase 3 seed leads are not assigned to Counsellors, so the initial queue is empty until a Telecaller handoff is completed in All Leads. No Coordinator workflow, Registration closure, backend, or source JSON updates are included.

## Center Coordinator and appearance

The Center Coordinator route lists Registration leads with searchable/filterable/sortable/paginated records, details, edits, and staff reassignment to active Telecallers or Counsellors. A separate confirmation closes eligible leads to `Closed` and records audit history; pending follow-ups are ended with the closed lead. Past pending follow-up dates/times highlight the entire row red across applicable lead and follow-up tables and clear after completion or rescheduling. Dark mode is the default and Settings provides a persisted Dark/Light toggle. Role checks are frontend workflow demonstrations; there is no authentication, backend, or database.

## Dashboard and lead display updates

The dashboard uses a unified framed layout with follow-up tables above call activity and the lead conversion funnel, arranged in responsive two-column sections on wide screens. Assigned staff remains editable and available in lead details, while assignment columns are omitted from lead tables. Legacy `New / Initial` fixture values are displayed and filtered as `New Lead` without rewriting the source JSON. The outbound CSV/XLSX import dialog uses a taller, internally scrollable responsive viewport so its controls remain accessible.

## Pipeline

The Pipeline board groups the shared session leads into New Lead, Follow-up, Walked-in, Registration, and Closed columns. Search, priority, and source filters work across stages. Drag-and-drop and accessible move selectors share the existing role/status checks: handoffs and lead closure require their existing confirmation flows, and all changes update All Leads, follow-ups, assignments, and audit history through shared frontend state.
