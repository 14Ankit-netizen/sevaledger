import crypto from "node:crypto";
import { promisify } from "node:util";
import { config } from "../config.js";
import { HttpError } from "../middleware/errorHandler.js";

const scryptAsync = promisify(crypto.scrypt);

export function generateId() {
  return crypto.randomBytes(12).toString("hex");
}

export function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = await scryptAsync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function requireSigningSecret() {
  if (!config.jwtSecretConfigured || !config.jwtSecret) {
    throw new HttpError(
      503,
      "Server authentication secret is not configured. Set JWT_SECRET in Environment Variables."
    );
  }
  return config.jwtSecret;
}

export function signPayload(payloadObj) {
  const secret = requireSigningSecret();
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySignedPayload(token) {
  if (!config.jwtSecretConfigured || !config.jwtSecret) return null;
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expectedSig = crypto
    .createHmac("sha256", config.jwtSecret)
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name || "",
    display_name: row.display_name || "",
    role: row.role,
    avatar_uri: row.avatar_uri || "",
    email_verified: Boolean(row.email_verified),
    mfa_totp_enabled: Boolean(row.mfa_totp_enabled),
    mfa_sms_enabled: Boolean(row.mfa_sms_enabled),
    created_date: row.created_date,
    updated_date: row.updated_date,
  };
}
