# Project conventions

- Keep this application frontend-only; do not add a backend, database, or API for CRM features.
- Preserve the established Phase 1 shell and use reusable components for shared behavior.
- Route unexpected component rendering failures through `src/components/common/ErrorBoundary.jsx`.
- Send errors, warnings, and informational reports through `src/utils/logger.js`; do not write logs from UI components.
- Vite may append development reports to `logs/application.log` through its development-only plugin. Never use localStorage or sessionStorage for logs, and never expose the development log endpoint in a production build.
- Production browser logging falls back to `console.error()` until a logging destination is configured. A browser cannot append directly to a local file.
- Keep error context useful while excluding passwords, tokens, secrets, and authentication data. Logging must be best-effort and must not crash the app.
- Run `npm run build` and `npm run lint` after implementation changes. Record actual completion status in `PROJECT_TRACKER.md`.
