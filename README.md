# SevaLedger

Community Finance & Seva Management application running independently with React, Vite, Express, and SQLite.

## Prerequisites

- **Node.js 22.5+ or 24/26 LTS** (uses Node's built-in `node:sqlite` driver — no native C++ build tools required)
- **npm**

## 1. Installation

```bash
npm install
```

## 2. Environment Setup

Copy `.env.example` to `.env` and adjust values as needed:

```bash
cp .env.example .env
```

> **Note:** In local development, if `SMTP_HOST` is not configured, registration verification OTP codes and password-reset links are printed directly in the backend server terminal. Google sign-in activates automatically when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are provided.

## 3. Database Setup (SQLite)

Initialize `app.db` (also runs automatically on server startup):

```bash
npm run db:init
```

Create your initial Admin account:

```bash
npm run create-admin -- admin@example.com StrongPassword123 "Admin Name"
```

## 4. Running Locally

### Single-Command Development Startup (Recommended)

Runs both the Express API server (`http://localhost:3001`) and the Vite frontend (`http://localhost:5173`) with `/api` proxying:

```bash
npm run dev
```

### Separate Terminals

Backend API server:

```bash
npm run dev:server
```

Frontend dev server:

```bash
npm run dev:client
```

## 5. Production Build & Execution

Build the React frontend into `dist/` and start the Express server (which serves both `/api` and the built frontend):

```bash
npm run build
npm start
```

## 6. Checks & Tests

```bash
npm test
npm run lint
npm run typecheck
```
