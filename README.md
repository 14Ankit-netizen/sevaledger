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

## 5. Team Collaboration (Connecting Multiple Laptops to One Shared Backend & Database)

Because `app.db` (SQLite) is stored locally and excluded from Git (`.gitignore`), running the backend separately on each teammate's laptop creates isolated empty databases with no Admin account.

To share **one database and one authentication server** across all teammates' laptops:

1. Host the backend + persistent SQLite volume (`/data/app.db`, `/data/uploads`) on a shared server (for example Railway, Render with Persistent Disk, or a VPS), and create your Admin account(s) on that server (`npm run create-admin -- ...`).
2. On the shared backend, set `APP_URL` to your deployed URL and include any allowed teammate local dev origins in `CORS_ORIGINS` (for example `http://localhost:5173,http://localhost:5174`).
3. Teammates can either open the hosted URL directly **or** run only the frontend locally against the shared backend by setting `VITE_API_PROXY_TARGET=https://your-shared-backend.example.com` (or `VITE_API_BASE_URL=...`) in `.env` and running:

```bash
npm run dev:client
```

## 6. Production Build & Execution

Build the React frontend into `dist/` and start the Express server (which serves both `/api` and the built frontend):

```bash
npm run build
npm start
```

## 7. Checks & Tests

```bash
npm test
npm run lint
npm run typecheck
```
