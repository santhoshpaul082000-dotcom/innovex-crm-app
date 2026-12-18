# Local Setup & Developer Guide

## Prerequisites
- **Node.js** (v20+ recommended) and **npm**

## 1. Install Dependencies
```bash
npm install
```
> **Windows PowerShell note:** If `npm` is blocked by execution policy (`npm.ps1 cannot be loaded`), use `npm.cmd` instead (e.g., `npm.cmd install`, `npm.cmd run dev`, `npm.cmd test`).

## 2. Environment Configuration (`.env`)
The `.env` file at the project root is committed intentionally so the team can customize branding out of the box:
```env
VITE_APP_NAME=Innovex
VITE_APP_FULL_NAME=Innovex CRM
VITE_APP_LOGO_LETTER=I
```
Update these values and restart the dev server to change the sidebar name, footer label, and logo badge.

## 3. Run Locally
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

## 4. Test, Lint & Build
```bash
npm test          # Run all 65 unit & component tests (node --test)
npm run lint      # Run ESLint across the codebase
npm run build     # Build production bundle into dist/
```

## 5. Key Notes for Contributors & AI Agents
- **Frontend-only:** All CRM data lives in `src/data/*.json` and updates are kept in React session state. Never mutate source JSON at runtime.
- **Conventions:** Follow `AGENTS.md` for module boundaries, centralized logging (`src/utils/logger.js`), and `PROJECT_TRACKER.md` updates.
- **Theme:** Dark mode is the default; users can toggle Dark/Light mode from the header Sun/Moon button or Settings.
