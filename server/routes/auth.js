import { Router } from "express";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { config } from "../config.js";
import { getDb } from "../db/database.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errorHandler.js";
import {
  generateId,
  generateOtpCode,
  generateToken,
  hashPassword,
  requireSigningSecret,
  sanitizeUser,
  sha256,
  signPayload,
  verifyPassword,
} from "../utils/crypto.js";
import { sendEmail } from "../utils/mailer.js";

const router = Router();

function isHttpsRequest(req) {
  const proto = req.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return Boolean(req.secure);
}

function getRequestOrigin(req) {
  if (process.env.APP_URL) return config.appUrl;
  const host = req.get("host");
  if (host) return `${isHttpsRequest(req) ? "https" : "http"}://${host}`;
  return config.appUrl;
}

function setSessionCookie(req, res, token) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: config.sessionTtlDays * 24 * 60 * 60 * 1000,
  });
}

async function issueSession(req, res, user) {
  requireSigningSecret();
  const db = await getDb();
  const sessionId = generateId();
  const expiresMs = Date.now() + config.sessionTtlDays * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(expiresMs).toISOString();
  const token = signPayload({ sid: sessionId, uid: user.id, exp: expiresMs });

  await db.run(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_date)
     VALUES (?, ?, ?, ?, ?)`,
    sessionId,
    user.id,
    sha256(token),
    expiresAt,
    new Date().toISOString()
  );

  setSessionCookie(req, res, token);
  return { access_token: token, user: sanitizeUser(user) };
}

async function createMfaChallenge(userId, action = "login") {
  const db = await getDb();
  const id = generateId();
  const rawToken = generateToken(32);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  await db.run(
    `INSERT INTO mfa_challenges (id, user_id, action, token_hash, expires_at, created_date)
     VALUES (?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    action,
    sha256(rawToken),
    expiresAt,
    now
  );

  return { id, rawToken };
}

async function getMfaChallengeFromReq(req) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) throw new HttpError(401, "Your sign-in expired. Please sign in again.");

  const db = await getDb();
  const row = await db.get("SELECT * FROM mfa_challenges WHERE token_hash = ?", sha256(token));
  if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
    throw new HttpError(401, "Your sign-in expired. Please sign in again.");
  }
  const user = await db.get("SELECT * FROM users WHERE id = ?", row.user_id);
  if (!user) throw new HttpError(401, "Your sign-in expired. Please sign in again.");
  return { challenge: row, user };
}

async function rotateMfaChallenge(challengeId) {
  const db = await getDb();
  const rawToken = generateToken(32);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await db.run(
    "UPDATE mfa_challenges SET token_hash = ?, expires_at = ? WHERE id = ?",
    sha256(rawToken),
    expiresAt,
    challengeId
  );
  return rawToken;
}

function verifyTotpCode(secretBase32, code) {
  if (!secretBase32 || !code) return false;
  const totp = new OTPAuth.TOTP({
    issuer: config.appName,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
  const delta = totp.validate({ token: String(code).trim(), window: 1 });
  return delta !== null;
}

function maskPhone(phone) {
  if (!phone) return null;
  const str = String(phone);
  if (str.length <= 4) return str;
  return `${"*".repeat(Math.max(2, str.length - 4))}${str.slice(-4)}`;
}

function getEnrolledMethods(user) {
  const methods = [];
  if (user.mfa_totp_enabled && user.mfa_totp_secret) methods.push("totp");
  if (user.mfa_sms_enabled && user.mfa_phone) methods.push("sms");
  return methods;
}

async function isDeviceTrusted(req, userId) {
  const raw = req.cookies?.[config.trustedDeviceCookieName];
  if (!raw) return false;
  const db = await getDb();
  const row = await db.get(
    "SELECT id, expires_at FROM mfa_trusted_devices WHERE user_id = ? AND device_token_hash = ?",
    userId,
    sha256(raw)
  );
  return Boolean(row && new Date(row.expires_at).getTime() > Date.now());
}

async function trustCurrentDevice(req, res, userId) {
  const db = await getDb();
  const raw = generateToken(32);
  const expiresMs = Date.now() + 30 * 24 * 60 * 60 * 1000;
  await db.run(
    `INSERT INTO mfa_trusted_devices (id, user_id, device_token_hash, expires_at, created_date)
     VALUES (?, ?, ?, ?, ?)`,
    generateId(),
    userId,
    sha256(raw),
    new Date(expiresMs).toISOString(),
    new Date().toISOString()
  );
  res.cookie(config.trustedDeviceCookieName, raw, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

// Public settings & login options
router.get("/login-info", (_req, res) => {
  res.json({
    id: "local",
    name: config.appName,
    auth_config: {
      mfa_policy: config.mfaPolicy,
      enable_username_password: true,
      enable_google_login: false,
      enable_microsoft_login: false,
      enable_facebook_login: false,
      enable_apple_login: false,
      enable_sso_login: false,
    },
  });
});

// Registration + email OTP
router.post("/register", async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpError(400, "Please enter a valid email address.");
    }
    if (password.length < 8) {
      throw new HttpError(400, "Password must be at least 8 characters long.");
    }

    const db = await getDb();
    const existing = await db.get("SELECT id FROM users WHERE LOWER(email) = LOWER(?)", email);
    if (existing) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const passwordHash = await hashPassword(password);
    const code = generateOtpCode();
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    await db.run("DELETE FROM otp_codes WHERE LOWER(email) = LOWER(?) AND purpose = 'register'", email);
    await db.run(
      `INSERT INTO otp_codes (id, email, purpose, code_hash, pending_password_hash, expires_at, attempts, created_date)
       VALUES (?, ?, 'register', ?, ?, ?, 0, ?)`,
      generateId(),
      email,
      sha256(code),
      passwordHash,
      expiresAt,
      now
    );

    await sendEmail({
      to: email,
      subject: `${config.appName} — Verify your email`,
      text: `Your ${config.appName} verification code is: ${code}\nIt expires in 15 minutes.`,
      html: `<p>Your ${config.appName} verification code is: <strong>${code}</strong></p><p>It expires in 15 minutes.</p>`,
    });

    res.json({ ok: true, message: "Verification code sent." });
  } catch (err) {
    next(err);
  }
});

router.post("/verify-otp", async (req, res, next) => {
  try {
    requireSigningSecret();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const otpCode = String(req.body?.otpCode || req.body?.code || "").trim();
    if (!email || !otpCode) {
      throw new HttpError(400, "Email and verification code are required.");
    }

    const db = await getDb();
    const otpRow = await db.get(
      "SELECT * FROM otp_codes WHERE LOWER(email) = LOWER(?) AND purpose = 'register' ORDER BY created_date DESC LIMIT 1",
      email
    );

    if (!otpRow || new Date(otpRow.expires_at).getTime() <= Date.now()) {
      throw new HttpError(400, "Verification code has expired. Please request a new one.");
    }
    if (otpRow.attempts >= 5) {
      throw new HttpError(429, "Too many failed attempts. Please request a new code.");
    }
    if (otpRow.code_hash !== sha256(otpCode)) {
      await db.run("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?", otpRow.id);
      throw new HttpError(400, "Invalid verification code.");
    }

    const existing = await db.get("SELECT id FROM users WHERE LOWER(email) = LOWER(?)", email);
    if (existing) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const id = generateId();
    const now = new Date().toISOString();
    // New registrations always start as Normal User ('user').
    await db.run(
      `INSERT INTO users (id, email, password_hash, full_name, display_name, role, avatar_uri, email_verified, created_date, updated_date)
       VALUES (?, ?, ?, '', '', 'user', '', 1, ?, ?)`,
      id,
      email,
      otpRow.pending_password_hash,
      now,
      now
    );

    await db.run("DELETE FROM otp_codes WHERE LOWER(email) = LOWER(?) AND purpose = 'register'", email);
    const createdUser = await db.get("SELECT * FROM users WHERE id = ?", id);
    res.status(201).json(await issueSession(req, res, createdUser));
  } catch (err) {
    next(err);
  }
});

router.post("/resend-otp", async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) throw new HttpError(400, "Email is required.");

    const db = await getDb();
    const pending = await db.get(
      "SELECT * FROM otp_codes WHERE LOWER(email) = LOWER(?) AND purpose = 'register' ORDER BY created_date DESC LIMIT 1",
      email
    );
    if (!pending) {
      throw new HttpError(400, "No pending registration found for this email.");
    }

    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await db.run(
      "UPDATE otp_codes SET code_hash = ?, expires_at = ?, attempts = 0, created_date = ? WHERE id = ?",
      sha256(code),
      expiresAt,
      new Date().toISOString(),
      pending.id
    );

    await sendEmail({
      to: email,
      subject: `${config.appName} — New verification code`,
      text: `Your new ${config.appName} verification code is: ${code}\nIt expires in 15 minutes.`,
      html: `<p>Your new ${config.appName} verification code is: <strong>${code}</strong></p>`,
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Login
router.post("/login", async (req, res, next) => {
  try {
    requireSigningSecret();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const mfaAction = req.headers["x-app-mfa-action"] === "manage" ? "manage" : "login";

    if (!email || !password) {
      throw new HttpError(400, "Email and password are required.");
    }

    const db = await getDb();
    const user = await db.get("SELECT * FROM users WHERE LOWER(email) = LOWER(?)", email);
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      throw new HttpError(401, "Invalid email or password");
    }

    const methods = getEnrolledMethods(user);
    if (mfaAction === "manage") {
      const { rawToken } = await createMfaChallenge(user.id, "manage");
      return res.json({
        mfa_required: true,
        next_step: methods.length ? "verify" : "enroll",
        mfa_session_token: rawToken,
        mfa_methods: methods,
        phone_hint: maskPhone(user.mfa_phone),
      });
    }

    const mfaRequired =
      (methods.length > 0 || config.mfaPolicy === "required") &&
      !(await isDeviceTrusted(req, user.id));

    if (mfaRequired) {
      const { rawToken } = await createMfaChallenge(user.id, "login");
      return res.json({
        mfa_required: true,
        next_step: methods.length ? "verify" : "enroll",
        mfa_session_token: rawToken,
        mfa_methods: methods,
        phone_hint: maskPhone(user.mfa_phone),
      });
    }

    return res.json(await issueSession(req, res, user));
  } catch (err) {
    next(err);
  }
});

// Logout
router.post("/logout", async (req, res, next) => {
  try {
    if (req.sessionId) {
      const db = await getDb();
      await db.run("DELETE FROM sessions WHERE id = ?", req.sessionId);
    }
    res.clearCookie(config.cookieName, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(req),
      path: "/",
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Current authenticated user
router.get("/me", requireAuth, (req, res) => {
  res.json(req.user);
});

router.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const updates = {};
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "display_name")) {
      const displayName = String(req.body.display_name || "").trim();
      if (displayName.length > 60) {
        throw new HttpError(400, "Display name must be 60 characters or fewer.");
      }
      updates.display_name = displayName;
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "avatar_uri")) {
      updates.avatar_uri = String(req.body.avatar_uri || "").trim();
    }

    const db = await getDb();
    const existing = await db.get("SELECT * FROM users WHERE id = ?", req.user.id);
    if (!existing) throw new HttpError(404, "User not found");

    const entries = Object.entries(updates);
    if (entries.length > 0) {
      const now = new Date().toISOString();
      const setSql = [...entries.map(([k]) => `${k} = ?`), "updated_date = ?"];
      const vals = [...entries.map(([, v]) => v), now];
      if (updates.display_name && !existing.full_name) {
        setSql.push("full_name = ?");
        vals.push(updates.display_name);
      }
      vals.push(req.user.id);
      await db.run(`UPDATE users SET ${setSql.join(", ")} WHERE id = ?`, ...vals);
    }

    const updated = await db.get("SELECT * FROM users WHERE id = ?", req.user.id);
    res.json(sanitizeUser(updated));
  } catch (err) {
    next(err);
  }
});

router.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    if (!currentPassword || newPassword.length < 8) {
      throw new HttpError(400, "Choose a new password with at least 8 characters.");
    }

    const db = await getDb();
    const user = await db.get("SELECT * FROM users WHERE id = ?", req.user.id);
    if (!user || !(await verifyPassword(currentPassword, user.password_hash))) {
      throw new HttpError(400, "Current password is incorrect.");
    }

    const newHash = await hashPassword(newPassword);
    await db.run(
      "UPDATE users SET password_hash = ?, updated_date = ? WHERE id = ?",
      newHash,
      new Date().toISOString(),
      req.user.id
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Password reset
router.post("/reset-password-request", async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) return res.json({ ok: true });

    const db = await getDb();
    const user = await db.get("SELECT id, email FROM users WHERE LOWER(email) = LOWER(?)", email);
    if (user) {
      const rawToken = generateToken(32);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      await db.run(
        `INSERT INTO password_resets (id, user_id, token_hash, expires_at, used, created_date)
         VALUES (?, ?, ?, ?, 0, ?)`,
        generateId(),
        user.id,
        sha256(rawToken),
        expiresAt,
        new Date().toISOString()
      );

      const resetUrl = `${getRequestOrigin(req)}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await sendEmail({
        to: user.email,
        subject: `${config.appName} — Reset your password`,
        text: `Reset your ${config.appName} password using this link (expires in 1 hour):\n${resetUrl}`,
        html: `<p>Reset your ${config.appName} password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
      });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/reset-password", async (req, res, next) => {
  try {
    const resetToken = String(req.body?.resetToken || "").trim();
    const newPassword = String(req.body?.newPassword || "");
    if (!resetToken || newPassword.length < 8) {
      throw new HttpError(400, "A valid reset token and password (min 8 chars) are required.");
    }

    const db = await getDb();
    const resetRow = await db.get(
      "SELECT * FROM password_resets WHERE token_hash = ? AND used = 0",
      sha256(resetToken)
    );

    if (!resetRow || new Date(resetRow.expires_at).getTime() <= Date.now()) {
      throw new HttpError(400, "This password reset link is invalid or has expired.");
    }

    const newHash = await hashPassword(newPassword);
    await db.run(
      "UPDATE users SET password_hash = ?, updated_date = ? WHERE id = ?",
      newHash,
      new Date().toISOString(),
      resetRow.user_id
    );
    await db.run("UPDATE password_resets SET used = 1 WHERE id = ?", resetRow.id);
    await db.run("DELETE FROM sessions WHERE user_id = ?", resetRow.user_id);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---- MFA routes (TOTP authenticator app + device trust + SMS guard) ----

router.post("/mfa/totp/setup", async (req, res, next) => {
  try {
    const { challenge, user } = await getMfaChallengeFromReq(req);
    const secret = new OTPAuth.Secret({ size: 20 });
    const totp = new OTPAuth.TOTP({
      issuer: config.appName,
      label: user.email,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret,
    });
    const uri = totp.toString();
    const qrCode = await QRCode.toDataURL(uri, { width: 220, margin: 1 });
    const formatted = secret.base32.replace(/(.{4})/g, "$1 ").trim();

    const db = await getDb();
    await db.run(
      "UPDATE mfa_challenges SET pending_totp_secret = ? WHERE id = ?",
      secret.base32,
      challenge.id
    );

    res.json({ qr_code: qrCode, secret_formatted: formatted });
  } catch (err) {
    next(err);
  }
});

router.post("/mfa/totp/verify", async (req, res, next) => {
  try {
    const { challenge, user } = await getMfaChallengeFromReq(req);
    const code = String(req.body?.code || "").trim();
    const rememberDevice = Boolean(req.body?.remember_device);

    if (!challenge.pending_totp_secret || !verifyTotpCode(challenge.pending_totp_secret, code)) {
      throw new HttpError(400, "Invalid code. Check your authenticator app and try again.");
    }

    const db = await getDb();
    await db.run(
      "UPDATE users SET mfa_totp_enabled = 1, mfa_totp_secret = ?, updated_date = ? WHERE id = ?",
      challenge.pending_totp_secret,
      new Date().toISOString(),
      user.id
    );

    if (challenge.action === "manage") {
      const mfaManagementToken = await rotateMfaChallenge(challenge.id);
      return res.json({ ok: true, mfa_management_token: mfaManagementToken });
    }

    await db.run("DELETE FROM mfa_challenges WHERE id = ?", challenge.id);
    if (rememberDevice) await trustCurrentDevice(req, res, user.id);
    const updatedUser = await db.get("SELECT * FROM users WHERE id = ?", user.id);
    return res.json(await issueSession(req, res, updatedUser));
  } catch (err) {
    next(err);
  }
});

router.post("/mfa/verify", async (req, res, next) => {
  try {
    const { challenge, user } = await getMfaChallengeFromReq(req);
    const code = String(req.body?.code || "").trim();
    const method = req.body?.method || "totp";
    const rememberDevice = Boolean(req.body?.remember_device);

    if (method !== "totp") {
      throw new HttpError(400, "SMS verification requires external SMS provider credentials.");
    }
    if (!user.mfa_totp_enabled || !verifyTotpCode(user.mfa_totp_secret, code)) {
      throw new HttpError(400, "Invalid verification code. Please try again.");
    }

    if (challenge.action === "manage") {
      const mfaManagementToken = await rotateMfaChallenge(challenge.id);
      return res.json({ ok: true, mfa_management_token: mfaManagementToken });
    }

    const db = await getDb();
    await db.run("DELETE FROM mfa_challenges WHERE id = ?", challenge.id);
    if (rememberDevice) await trustCurrentDevice(req, res, user.id);
    return res.json(await issueSession(req, res, user));
  } catch (err) {
    next(err);
  }
});

router.get("/mfa/status", async (req, res, next) => {
  try {
    const { user } = await getMfaChallengeFromReq(req);
    res.json({
      methods: getEnrolledMethods(user),
      phone_hint: maskPhone(user.mfa_phone),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/mfa/disable", async (req, res, next) => {
  try {
    const { challenge, user } = await getMfaChallengeFromReq(req);
    const { method, code } = req.body || {};
    if (method !== "totp") {
      throw new HttpError(400, "Unsupported MFA method.");
    }
    if (!verifyTotpCode(user.mfa_totp_secret, code)) {
      throw new HttpError(400, "Invalid verification code.");
    }

    const db = await getDb();
    await db.run(
      "UPDATE users SET mfa_totp_enabled = 0, mfa_totp_secret = NULL, updated_date = ? WHERE id = ?",
      new Date().toISOString(),
      user.id
    );

    const mfaManagementToken = await rotateMfaChallenge(challenge.id);
    res.json({ ok: true, mfa_management_token: mfaManagementToken });
  } catch (err) {
    next(err);
  }
});

router.post("/mfa/trusted-devices/clear", async (req, res, next) => {
  try {
    const { challenge, user } = await getMfaChallengeFromReq(req);
    const code = String(req.body?.code || "").trim();
    if (!verifyTotpCode(user.mfa_totp_secret, code)) {
      throw new HttpError(400, "Invalid verification code.");
    }
    const db = await getDb();
    await db.run("DELETE FROM mfa_trusted_devices WHERE user_id = ?", user.id);
    res.clearCookie(config.trustedDeviceCookieName, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(req),
      path: "/",
    });
    const mfaManagementToken = await rotateMfaChallenge(challenge.id);
    res.json({ ok: true, mfa_management_token: mfaManagementToken });
  } catch (err) {
    next(err);
  }
});

router.post("/mfa/sms/send-code", (_req, _res, next) => {
  next(
    new HttpError(
      501,
      "SMS MFA requires configuring an external SMS provider (e.g. Twilio) on the server. Use the authenticator app option instead."
    )
  );
});

router.post("/mfa/sms/verify", (_req, _res, next) => {
  next(new HttpError(501, "SMS MFA is not configured."));
});

router.post("/mfa/resend", (_req, _res, next) => {
  next(new HttpError(501, "SMS MFA is not configured."));
});

export default router;
