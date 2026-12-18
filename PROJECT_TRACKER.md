# Innovex CRM project tracker

## Phase 1 - Project foundation and shared layout

- Status: Complete
- Shared responsive layout, reusable UI components, navigation, breadcrumbs, and six placeholder routes are in place.
- Tailwind CSS v4, React Router DOM, and Lucide React are configured.
- Production build and lint passed before Phase 1 was committed.

## Phase 2 - Centralized error handling and logging

- Status: Complete
- React error boundary, global JavaScript error and unhandled rejection capture, reusable logger APIs, and development-only file logging are implemented.
- Logging, fallback rendering, and production build behavior were verified.
- Production build, lint, commit, and push completed.

## Phase 3 - Mock JSON data architecture

- Status: Complete
- [x] Create centralized JSON datasets for staff, leads, comments, follow-ups, assignments, notifications, and dashboard summaries.
- [x] Add mock-data access helpers for ID lookup, lead filtering, and lead history retrieval.
- [x] Add automated integrity tests for schema, unique IDs, foreign keys, dates/times, and dashboard aggregate consistency.
- [x] Document mock-data conventions and purpose.
- [x] Run `npm test`; all 5 integrity tests passed.
- [x] Run `npm run build` and `npm run lint` successfully.
- [x] Commit and push Phase 3.

## Phase 4 - Innovex CRM dashboard

- Status: In progress
- [x] Replace only the Dashboard placeholder route with the dashboard feature.
- [x] Add today's and overdue follow-up tables with sorting, salesperson names, priority badges, details/edit modals, and phone actions.
- [x] Add inclusive local-date filtering, call activity chart, and lead conversion funnel from Phase 3 data.
- [x] Add loading skeletons, empty states, responsive table/chart containers, and data error fallback through the Phase 2 logger.
- [x] Add JSDoc comments for dashboard functions and focused dashboard/data tests.
- [x] `npm run test` passed all 15 checks; `npm run lint` and `npm run build` passed.
- [x] Server-rendered markup and responsive overflow/breakpoint classes are covered by component checks.
- [ ] Complete a live browser viewport and console check.
- [x] Commit and push Phase 4.
- Pending issue: Installed Chrome and Edge exit before returning page markup in this environment. The Vite SSR tests verify component markup, action callbacks, empty states, and responsive classes, but a live viewport/console check remains unavailable.

## Phase 5 - Telecaller module

- Status: Complete
- [x] Add inbound, outbound, and follow-up routes backed by shared frontend state initialized from Phase 3 JSON.
- [x] Add reusable lead tables with search, column filters, sorting, pagination, resolved salesperson names, and view/edit/delete actions.
- [x] Add local CSV/XLSX import with file-size/row limits, column mapping, preview, field validation, and duplicate-phone detection.
- [x] Add lead editing and deletion confirmation; keep changes in app state without modifying source JSON.
- [x] Add follow-up status/date handling and rescheduling; add Counsellor transfer confirmation, eligibility checks, Walked-in status update, and in-memory transfer history.
- [x] Extend lead details to show comments and available transfer history; route exceptions through the Phase 2 logger.
- [x] Add JSDoc and document Phase 5 conventions.
- [x] `npm run test` passed all 28 tests.
- [x] Run `npm run test` (28 tests passed), `npm run lint`, and `npm run build`.
- [x] Commit and push Phase 5 (`b7271ab`).
- Pending issue: Phase 4's live browser viewport/console check remains unavailable in this environment; SSR/component and responsive-class coverage remains in place.

## Phase 6 - All Lead Management

- Status: Complete
- [x] Replace the All Leads placeholder with the full responsive table, global search, status/source/priority/assignee filters, sorting, pagination, and a distinct transfer column.
- [x] Add lead details with pipeline progression, comments by staff name/role and timestamp, recent activity, follow-up history, and quick actions.
- [x] Add role-gated editing for lead fields, source, assignment, follow-up schedule, and status; validate user/contact/date values and status permissions.
- [x] Add validated comments, chronological audit history for creation/assignment/comments/follow-ups/transfers/status and other updates.
- [x] Add confirmed deletion and remove all related records from frontend session state to preserve references.
- [x] Add JSDoc, error logging, role/data utility tests, and rendered page/modal coverage.
- [x] Run `npm run test` (36 tests passed), `npm run lint`, and `npm run build` successfully.
- [x] Commit `554b868` and push Phase 6 to `origin/main`.
- Pending issue: Authentication is out of scope; All Leads demonstrates permissions using a selectable active mock staff identity. Phase 4's prior live browser viewport check remains pending.

## Phase 7 - Lead assignment, transfer, comments, and history

- Status: Complete
- [x] Add Coordinator-only assignment/reassignment to active Telecallers or Counsellors and keep unfinished follow-up ownership aligned.
- [x] Add sequential role-based transfer: assigned Telecaller to active Counsellor (`Walked-in`), then assigned Counsellor to active Center Coordinator (`Registration`); prevent stale, invalid, or duplicate handoffs.
- [x] Add role-aware comments for staff assigned to a lead and Center Coordinators, with author name/role/date/time and empty states.
- [x] Add normalized in-memory audit history for lead creation, assignment/reassignment, transfers, status changes, comments, and follow-up scheduling/rescheduling.
- [x] Keep all updates session-only and remove related records on deletion; retain the Registration-to-Closed workflow for Phase 9.
- [x] Add role/assignment/transfer/comment/history consistency tests and modal coverage.
- [x] Run `npm run test` (43 tests passed), `npm run build`, and `npm run lint` successfully.
- [x] Commit `c3cd685` and push Phase 7 to `origin/main`.
- Pending issue: There is no authentication; the active mock staff identity selector demonstrates permissions only. Phase 4's live browser viewport check remains pending.

## Phase 8 - Counsellor module

- Status: Complete
- [x] Add the Counsellor route and sidebar link with a queue scoped to active Counsellor-owned Walked-in leads; reuse the shared lead table's search, filters, sorting, pagination, and transfer column.
- [x] Add a counselling editor for course/program, remarks, student requirements, outcome, and validated optional follow-up date/time.
- [x] Reuse lead details, chronological comments, and normalized audit history; record counselling updates, comments, and follow-up scheduling/rescheduling in shared session state.
- [x] Add role/status-validated Counsellor-to-Center Coordinator confirmation; update lead status to Registration and keep assignment, transfer, follow-up ownership, and history consistent.
- [x] Add JSDoc, centralized exception logging, role/data/validation/follow-up/transfer tests, and rendered dashboard/modal coverage.
- [x] Run `npm test` (50 tests passed), `npm run lint`, and `npm run build` successfully.
- [x] Commit and push Phase 8 as a single delivery.
- Pending data note: Phase 3 seed leads are not assigned to Counsellors, so the queue initially shows an empty state until a Telecaller handoff is completed in All Leads. Phase 4's live browser viewport check remains pending.

## Phase 9 - Center Coordinator module and dark mode

- Status: Complete
- [x] Add a Center Coordinator route with Registration-only search, source/priority/assignee filters, sorting, pagination, assigned-staff details, and View/Edit/Close actions.
- [x] Reuse shared lead state for assignment/reassignment to active Telecallers or Counsellors; record assignment, follow-up ownership, schedule, and audit history consistently.
- [x] Add explicit close confirmation restricted to an active Center Coordinator; transition Registration to Closed, append actor/timestamp/status history, and end pending follow-up reminders.
- [x] Highlight complete rows for pending follow-up deadlines past local date/time across the Coordinator, shared lead tables, and Dashboard overdue tables. Completed or rescheduled reminders clear the highlight.
- [x] Add dark mode as the default theme and a Settings toggle for persisted Dark/Light preference; apply dark styling across shell, forms, tables, cards, and modals.
- [x] Add JSDoc, centralized logging, Coordinator/deadline/theme data tests, and rendered UI coverage.
- [x] Run `npm test` (60 tests passed), `npm run lint`, `npm run build`, and `git diff --check` successfully.
- [x] Commit and push Phase 9 as one delivery.
- Pending issue: The app demonstrates role checks with a fixed active Coordinator identity because authentication is outside scope. Phase 4's live browser viewport check remains pending; responsive markup and layout classes are covered by component checks.

## Phase 10 - Dashboard and lead management updates

- Status: Complete
- [x] Remove assigned staff columns from lead, follow-up, and registration tables while retaining assignment controls/filters and showing the assigned salesperson in lead details.
- [x] Display the initial lead status as `New Lead` throughout the UI with compatibility for legacy `New / Initial` fixture values and status transitions.
- [x] Increase outbound import modal height with a responsive, vertically scrollable content area.
- [x] Reframe the Dashboard as one surface with follow-up panels above call activity and conversion analytics, responsive two-column layouts, and shared date controls.
- [x] Add focused status compatibility and modal viewport tests; preserve source JSON.
- [x] Run `npm test` (61 tests passed), `npm run lint`, `npm run build`, and `git diff --check` successfully.
- Pending issue: A live browser viewport/console inspection is not available in the configured environment; responsive server-rendered markup checks cover the changed surfaces.

## Phase 11 - Pipeline module

- Status: Complete
- [x] Add the five-stage responsive Kanban board using shared lead state, search, source and priority filters, lead details, and active mock actor selection.
- [x] Add drag-and-drop and accessible stage selection; enforce role/status permissions and reuse transfer and Registration closure confirmations.
- [x] Synchronize status, assignment, pending follow-ups, and audit history with All Leads session state.
- [x] Add grouping/filter, role-permission, and server-rendered responsive board tests.
- [x] Run `npm test` (65 tests passed), `npm run lint`, `npm run build`, and `git diff --check` successfully.
- [x] Hide Pipeline board and column scrollbar chrome while preserving horizontal and vertical scrolling; ensure the app root fills the viewport.
- [x] Run `npm run build` and `npm run lint` after the Pipeline scrollbar fix (both passed).
- [x] Expand Pipeline to the available content width.
- [x] Constrain the app shell to the dynamic viewport and scroll page content within the main panel so the shell background and sidebar fill the browser window; set the dark document canvas to match the theme.
- [x] Run `npm run build` and `npm run lint` after the viewport shell fix (both passed).
- Pending issues: Browser-based drag interaction could not be exercised in this environment; drag event wiring is covered by markup, and the same move handler is used by the accessible stage selector.

## Phase 12 - UI polish, header search, priority sorting, and viewport fixes

- Status: Complete
- [x] Added header Sun/Moon theme toggle and global search with sidebar tab auto-suggest and lead search.
- [x] Redesigned Pipeline into a responsive 5-column grid (`grid-cols-1 md:grid-cols-2 xl:grid-cols-5`) and locked root viewport sizing to prevent outer page overflow.
- [x] Widened Lead details modals (`max-w-3xl`), increased Outbound import modal height, and fixed `.page-enter` transform so modal backdrops cover the full viewport.
- [x] Assigned `Walked-in` seed leads `L-2026-020` and `L-2026-021` to Counsellor `U004`.
- [x] Updated default sorting to priority-first (`High` → `Medium` → `Low`) across Inbound, Outbound, Counsellor, Center Coordinator, All Leads, and Pipeline, while keeping follow-up tables date-first.
- [x] Limited Dashboard Today's and Expired Follow-ups tables to top 3 records and aligned `DateRangeFilter` controls cleanly.
- [x] Improved success alert styling with dark-mode white text and dismiss buttons; refined light-mode contrast, borders, and collapsed sidebar header alignment.
- [x] Run `npm test` (65 tests passed), `npm run lint`, and `npm run build` successfully.

## Phase 13 - Pipeline header cleanup, AI Analyze, AI Chatbot, and .env setup

- Status: Complete
- [x] Removed Pipeline breadcrumb/title/subtitle and moved Acting staff inline into the filter bar; moved Pipeline to the top of the sidebar above Dashboard.
- [x] Added Show/Hide Filters toggle (hidden by default) and AI Analyze button + centered, scrollable `AiAnalyzeModal` on Dashboard.
- [x] Added floating `AiChatbot` with voice chat UI (listening/speaking indicators), file attachment chips, and inward responsive positioning (`bottom-8 right-8 sm:bottom-10 sm:right-10`).
- [x] Added `.env` (not gitignored) for dynamic app branding (`VITE_APP_NAME`, `VITE_APP_FULL_NAME`, `VITE_APP_LOGO_LETTER`) and `LOCAL_SETUP.md` for local developer/AI onboarding.
- [x] Run `npm test` (65 tests passed), `npm run lint`, and `npm run build` successfully.
