# Innovex CRM

Innovex CRM is a frontend-only React, Vite, and Tailwind CSS application. Start the development server with `npm run dev`; create a production build with `npm run build`.

## Error handling and logging

The root React `ErrorBoundary` provides a friendly recovery screen for rendering failures. Global JavaScript errors and unhandled promise rejections are collected by `src/utils/logger.js`. During development, reports are sent to a Vite-only middleware and appended to `logs/application.log`. The endpoint is registered only by Vite's `serve` command and is absent from production builds. Logging failures are best-effort and do not interrupt rendering.

A browser-only production app cannot append to a local `.log` file. In production the logger falls back to `console.error()` until a logging destination is configured. The development log is local and ignored by Git; do not send passwords, tokens, or authentication data in error messages or context.

The development log endpoint is `POST /__innovex-error-log` and is intended only for local Vite use.
