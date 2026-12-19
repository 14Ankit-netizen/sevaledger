import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, "..");

const isVercel = Boolean(process.env.VERCEL);
const isServerless = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NETLIFY
);

if (!isVercel) {
  dotenv.config({ path: path.join(ROOT_DIR, ".env") });
  dotenv.config({ path: path.join(ROOT_DIR, ".env.local"), override: true });
}

function parseOrigins(raw) {
  return String(raw || "")
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function detectDatabaseConfig() {
  const rawUrl = (
    process.env.TURSO_DATABASE_URL ||
    process.env.LIBSQL_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.DATABASE_URL ||
    ""
  ).trim();

  const authToken = (
    process.env.TURSO_AUTH_TOKEN ||
    process.env.LIBSQL_AUTH_TOKEN ||
    process.env.DATABASE_AUTH_TOKEN ||
    ""
  ).trim();

  if (/^postgres(ql)?:\/\//i.test(rawUrl)) {
    return { driver: "postgres", url: rawUrl, authToken: "" };
  }
  if (/^(libsql|https?):\/\//i.test(rawUrl)) {
    return { driver: "libsql", url: rawUrl, authToken };
  }
  const dbPath = (process.env.DATABASE_PATH || "").trim();
  if (isServerless && !dbPath.startsWith("/tmp/") && dbPath !== ":memory:") {
    return { driver: "unconfigured", url: "", authToken: "" };
  }
  return { driver: "sqlite", url: "", authToken: "" };
}

function resolveSecret() {
  const explicit = (
    process.env.JWT_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    ""
  ).trim();
  if (explicit.length >= 16) {
    return { secret: explicit, configured: true };
  }
  if (!isServerless) {
    const secretFile = path.join(ROOT_DIR, ".jwt-secret");
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, "utf8").trim();
      if (existing.length >= 16) return { secret: existing, configured: true };
    }
    const generated = crypto.randomBytes(48).toString("hex");
    try {
      fs.writeFileSync(secretFile, generated, { mode: 0o600 });
      return { secret: generated, configured: true };
    } catch {
      return { secret: generated, configured: true };
    }
  }
  return { secret: "", configured: false };
}

const vercelUrls = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "",
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
  process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : "",
].filter(Boolean);

const appUrls = parseOrigins(process.env.APP_URL || "");
const defaultAppUrl = appUrls[0] || vercelUrls[0] || "http://localhost:5173";
const corsOrigins = Array.from(
  new Set([
    ...appUrls,
    ...vercelUrls,
    ...parseOrigins(process.env.CORS_ORIGINS || ""),
    ...(appUrls.length === 0 && !isServerless ? ["http://localhost:5173"] : []),
  ])
);

const dbConfig = detectDatabaseConfig();
const secretInfo = resolveSecret();
const rawDbPath = (process.env.DATABASE_PATH || (isServerless ? "/tmp/app.db" : "./app.db")).trim();

export const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProd: (process.env.NODE_ENV || "development") === "production",
  isVercel,
  isServerless,
  host: process.env.HOST || "0.0.0.0",
  port: Number(process.env.PORT || 3001),
  appName: process.env.APP_NAME || "SevaLedger",
  appUrl: defaultAppUrl,
  corsOrigins,
  dbDriver: dbConfig.driver,
  databaseUrl: dbConfig.url,
  databaseAuthToken: dbConfig.authToken,
  databasePath: rawDbPath === ":memory:" ? ":memory:" : path.resolve(ROOT_DIR, rawDbPath),
  uploadDir: isServerless
    ? "/tmp/sevaledger-uploads"
    : path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || "./uploads"),
  jwtSecret: secretInfo.secret,
  jwtSecretConfigured: secretInfo.configured,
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
  mfaPolicy: process.env.MFA_POLICY || "optional",
};
