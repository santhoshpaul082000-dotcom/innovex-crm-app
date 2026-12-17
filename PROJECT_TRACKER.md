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
