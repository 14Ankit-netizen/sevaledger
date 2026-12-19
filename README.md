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

> **Note:** In local development, if `SMTP_HOST` is not configured, registration verification OTP codes and password-reset links are printed directly in the backend server terminal.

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

## 6. Deploying to Vercel (Frontend + Serverless API + Shared Database)

The repository includes [vercel.json](vercel.json) (SPA fallback + `/api/*` routing) and [api/index.js](api/index.js) (Express serverless handler).

Because Vercel serverless functions have a read-only bundle and ephemeral `/tmp` filesystem, configure a persistent remote database in **Vercel → Project Settings → Environment Variables**:

1. **Database** (choose one):
   - **Turso (hosted SQLite, recommended):** Set `TURSO_DATABASE_URL` (`libsql://...`) and `TURSO_AUTH_TOKEN`.
   - **PostgreSQL (Neon / Supabase / Vercel Postgres):** Connect via Vercel Storage or set `DATABASE_URL` / `POSTGRES_URL`.
2. **Security:** Set `JWT_SECRET` to a random 64-character hex string and `NODE_ENV=production`.
3. **Sync existing local data / create Admin in production:**
   ```bash
   # Push existing local app.db users & records into your remote DB:
   npm run db:sync-remote -- "<TURSO_OR_POSTGRES_URL>" "<TURSO_TOKEN_IF_USED>"

   # Or create a fresh Admin account directly in the remote DB:
   TURSO_DATABASE_URL="..." TURSO_AUTH_TOKEN="..." npm run create-admin -- admin@example.com StrongPassword123 "Admin Name"
   ```

## 7. Production Build & Execution (Self-Hosted Node Server)

Build the React frontend into `dist/` and start the Express server (which serves both `/api` and the built frontend):

```bash
npm run build
npm start
```

## 8. Checks & Tests

```bash
npm test
npm run lint
npm run typecheck
```
