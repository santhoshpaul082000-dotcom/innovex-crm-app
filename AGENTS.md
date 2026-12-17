# Project conventions

- Keep this application frontend-only; do not add a backend, database, or API for CRM features.
- Preserve the established Phase 1 shell and use reusable components for shared behavior.
- Route unexpected component rendering failures through `src/components/common/ErrorBoundary.jsx`.
- Send errors, warnings, and informational reports through `src/utils/logger.js`; do not write logs from UI components.
- Vite may append development reports to `logs/application.log` through its development-only plugin. Never use localStorage or sessionStorage for logs, and never expose the development log endpoint in a production build.
- Production browser logging falls back to `console.error()` until a logging destination is configured. A browser cannot append directly to a local file.
- Keep error context useful while excluding passwords, tokens, secrets, and authentication data. Logging must be best-effort and must not crash the app.
- Run `npm run build` and `npm run lint` after implementation changes. Record actual completion status in `PROJECT_TRACKER.md`.
- Keep frontend mock records as valid JSON files in `src/data/`; access them through `src/utils/mockData.js` rather than duplicating fixtures in components.
- Use unique stable IDs per collection and valid foreign keys across users, leads, comments, follow-ups, assignments, and notifications. Keep dates in `YYYY-MM-DD`, times in 24-hour `HH:mm`, and timestamps in ISO 8601 format.
- Use fictional names and contact details with `.example` email domains. Validate required fields, IDs, references, formats, and dashboard aggregates with `npm test` when changing mock data.
- Keep Dashboard-only components and date/funnel derivation helpers in `src/features/dashboard/`; preserve the shared shell and existing non-dashboard routes.
- Derive dashboard rows and summaries from the Phase 3 JSON and utilities. Sort cloned/derived records only, keep edits in memory, and never mutate source JSON.
- Compare follow-up dates as local `YYYY-MM-DD` calendar values and validate inclusive date ranges before applying them. Use the centralized logger with filename, function, and context if dashboard data preparation fails.
- Add JSDoc for every new dashboard function, including event handlers and data calculations. Keep dashboard filters, modal actions, and chart/table behavior covered by `npm run test`.
