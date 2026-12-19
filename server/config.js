import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(ROOT_DIR, ".env") });
dotenv.config({ path: path.join(ROOT_DIR, ".env.local"), override: true });

function resolveLocalSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  const secretFile = path.join(ROOT_DIR, ".jwt-secret");
  if (fs.existsSync(secretFile)) {
    return fs.readFileSync(secretFile, "utf8").trim();
  }
  const generated = crypto.randomBytes(48).toString("hex");
  try {
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  } catch {
    // Fallback to in-memory secret if filesystem is read-only
  }
  return generated;
}

function parseOrigins(raw) {
  return String(raw || "")
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

const appUrls = parseOrigins(process.env.APP_URL || "http://localhost:5173");
const corsOrigins = Array.from(
  new Set([
    ...appUrls,
    ...parseOrigins(process.env.CORS_ORIGINS || ""),
  ])
);

export const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProd: (process.env.NODE_ENV || "development") === "production",
  host: process.env.HOST || "0.0.0.0",
  port: Number(process.env.PORT || 3001),
  appName: process.env.APP_NAME || "SevaLedger",
  appUrl: appUrls[0] || "http://localhost:5173",
  corsOrigins,
  databasePath: path.resolve(ROOT_DIR, process.env.DATABASE_PATH || "./app.db"),
  uploadDir: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || "./uploads"),
  jwtSecret: resolveLocalSecret(),
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || 7),
  cookieName: "sevaledger_session",
  trustedDeviceCookieName: "sevaledger_mfa_device",
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "SevaLedger <no-reply@sevaledger.local>",
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    redirectUri:
      process.env.GOOGLE_REDIRECT_URI || "http://localhost:3001/api/auth/google/callback",
  },
  mfaPolicy: process.env.MFA_POLICY || "optional",
};
