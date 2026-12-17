# Innovex CRM project tracker

## Phase 1 – Project foundation and shared layout

- Status: Complete
- Shared responsive layout, reusable UI components, navigation, breadcrumbs, and six placeholder routes are in place.
- Tailwind CSS v4, React Router DOM, and Lucide React are configured.
- Production build and lint passed before Phase 1 was committed.

## Phase 2 – Centralized error handling and logging

- Status: Complete
- [x] Add a React error boundary with user-friendly fallback UI and reload action.
- [x] Capture global JavaScript errors and unhandled promise rejections.
- [x] Add reusable error, warning, and info logger APIs with best-effort failure handling.
- [x] Add a Vite development-only append logger for `logs/application.log` with date/time and source context.
- [x] Redact sensitive credential fields and verify repeated append behavior.
- [x] Document browser-only production logging limitations and project conventions.
- [x] Verify fallback rendering and exercise boundary, global-error, and rejection reporting paths through the Vite SSR harness.
- [x] Verify production build excludes the development logging endpoint.
- [x] `npm run build`, `npm run lint`, and `git diff --check` passed.
- [x] Commit and push Phase 2.

