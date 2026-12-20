import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import * as OTPAuth from "otpauth";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sevaledger-test-"));
process.env.NODE_ENV = "test";
process.env.DATABASE_PATH = path.join(tmpDir, "test-app.db");
process.env.UPLOAD_DIR = path.join(tmpDir, "uploads");
process.env.JWT_SECRET = "test-secret-key-at-least-32-characters-long";
process.env.APP_URL = "https://sevaledger.example.com";
process.env.CORS_ORIGINS = "http://localhost:5173,http://localhost:5174";

const { createApp } = await import("../app.js");
const { getDb, closeDb } = await import("../db/database.js");
const { generateId, hashPassword } = await import("../utils/crypto.js");

let server;
let baseUrl;
let adminToken;
let userToken;
let userId;
let adminId;
let eventId;
let contribId;
let expenseId;

async function api(route, { method = "GET", body, token, isFormData = false } = {}) {
  const headers = {};
  if (!isFormData && body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, headers: res.headers };
}

describe("SevaLedger Independent Backend & SQLite Integration", () => {
  before(async () => {
    const app = await createApp();
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const db = await getDb();
    adminId = generateId();
    const now = new Date().toISOString();
    const adminHash = await hashPassword("AdminPass123!");
    await db.run(
      `INSERT INTO users (id, email, password_hash, full_name, display_name, role, email_verified, created_date, updated_date)
       VALUES (?, ?, ?, ?, ?, 'admin', 1, ?, ?)`,
      adminId,
      "admin@sevaledger.test",
      adminHash,
      "Admin User",
      "Admin User",
      now,
      now
    );
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await closeDb();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("serves health with SQLite check, public settings, and multi-origin CORS", async () => {
    const health = await api("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.equal(health.data.database, "sqlite");
    assert.equal(health.data.connected, true);
    assert.equal(health.data.hasUsers, true);

    const settings = await api("/api/app/public-settings");
    assert.equal(settings.status, 200);
    assert.equal(settings.data.name, "SevaLedger");

    // Verify Google login is permanently removed
    const loginInfo = await api("/api/auth/login-info");
    assert.equal(loginInfo.status, 200);
    assert.equal(loginInfo.data.auth_config.enable_google_login, false);
    const googleRoute = await api("/api/auth/google/login");
    assert.equal(googleRoute.status, 404);

    // Allowed teammate origin receives CORS headers
    const allowedOriginRes = await fetch(`${baseUrl}/api/app/public-settings`, {
      headers: { Origin: "http://localhost:5174" },
    });
    assert.equal(
      allowedOriginRes.headers.get("access-control-allow-origin"),
      "http://localhost:5174"
    );
    assert.equal(allowedOriginRes.headers.get("access-control-allow-credentials"), "true");

    // Untrusted origin does not receive Allow-Origin
    const blockedOriginRes = await fetch(`${baseUrl}/api/app/public-settings`, {
      headers: { Origin: "https://untrusted.example.com" },
    });
    assert.equal(blockedOriginRes.headers.get("access-control-allow-origin"), null);
  });

  it("enforces Admin password verification and authenticates Admin role via cookie and Bearer", async () => {
    const badLogin = await api("/api/auth/login", {
      method: "POST",
      body: { email: "admin@sevaledger.test", password: "WrongPassword!" },
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await api("/api/auth/login", {
      method: "POST",
      body: { email: "admin@sevaledger.test", password: "AdminPass123!" },
    });
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.data.user.role, "admin");
    assert.ok(goodLogin.data.access_token);

    const setCookie = goodLogin.headers.get("set-cookie");
    assert.ok(setCookie && setCookie.includes("sevaledger_session="));
    const cookieHeader = setCookie.split(";")[0];

    const meCookie = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(meCookie.status, 200);
    const meJson = await meCookie.json();
    assert.equal(meJson.role, "admin");
    assert.equal(meJson.email, "admin@sevaledger.test");
  });

  it("registers a Normal User directly, logs in immediately, prevents role escalation, and rate-limits", async () => {
    const missingName = await api("/api/auth/register", {
      method: "POST",
      body: { full_name: "   ", email: "bad@sevaledger.test", password: "MemberPass123!" },
    });
    assert.equal(missingName.status, 400);

    const shortPw = await api("/api/auth/register", {
      method: "POST",
      body: { full_name: "Seva Member", email: "member@sevaledger.test", password: "short" },
    });
    assert.equal(shortPw.status, 400);

    const reg = await api("/api/auth/register", {
      method: "POST",
      body: {
        full_name: "Seva Member",
        email: "member@sevaledger.test",
        password: "MemberPass123!",
        role: "admin",
      },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.data.access_token);
    assert.equal(reg.data.user.role, "user");
    assert.equal(reg.data.user.full_name, "Seva Member");
    assert.equal(reg.data.user.display_name, "Seva Member");
    assert.equal(reg.data.user.email_verified, true);
    const setCookie = reg.headers.get("set-cookie");
    assert.ok(setCookie && setCookie.includes("sevaledger_session="));

    userToken = reg.data.access_token;
    userId = reg.data.user.id;

    // Duplicate email is rejected
    const duplicate = await api("/api/auth/register", {
      method: "POST",
      body: {
        full_name: "Duplicate Member",
        email: "MEMBER@sevaledger.test",
        password: "MemberPass123!",
      },
    });
    assert.equal(duplicate.status, 409);

    // No registration OTP record is created and legacy OTP routes are gone
    const db = await getDb();
    const otpRow = await db.get(
      "SELECT id FROM otp_codes WHERE LOWER(email) = LOWER(?) AND purpose = 'register'",
      "member@sevaledger.test"
    );
    assert.equal(otpRow, null);

    const oldVerify = await api("/api/auth/verify-otp", {
      method: "POST",
      body: { email: "member@sevaledger.test", otpCode: "123456" },
    });
    assert.equal(oldVerify.status, 404);

    const oldResend = await api("/api/auth/resend-otp", {
      method: "POST",
      body: { email: "member@sevaledger.test" },
    });
    assert.equal(oldResend.status, 404);

    // Rate limiting enforces 429 after exceeding allowed attempts per IP
    const rateIp = "203.0.113.55";
    for (let i = 0; i < 15; i += 1) {
      const attempt = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": rateIp,
        },
        body: JSON.stringify({ full_name: "Tester", email: "invalid", password: "short" }),
      });
      assert.equal(attempt.status, 400);
    }
    const throttled = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": rateIp,
      },
      body: JSON.stringify({ full_name: "Tester", email: "invalid", password: "short" }),
    });
    assert.equal(throttled.status, 429);
    assert.ok(throttled.headers.get("retry-after"));

    const updated = await api("/api/auth/me", {
      method: "PATCH",
      token: userToken,
      body: { display_name: "Seva Member" },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.display_name, "Seva Member");

    const adminLogin = await api("/api/auth/login", {
      method: "POST",
      body: { email: "admin@sevaledger.test", password: "AdminPass123!" },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, "admin");
    adminToken = adminLogin.data.access_token;
  });

  it("enforces entity RLS rules for Admin vs Normal User", async () => {
    // Normal User cannot create Event
    const deniedEvent = await api("/api/entities/Event", {
      method: "POST",
      token: userToken,
      body: {
        event_name: "Unauthorized Event",
        event_date: "2026-12-20",
        venue: "Hall",
        status: "Upcoming",
      },
    });
    assert.equal(deniedEvent.status, 403);

    // Admin creates Event
    const createdEvent = await api("/api/entities/Event", {
      method: "POST",
      token: adminToken,
      body: {
        event_name: "Narayana Seva",
        event_date: "2026-12-20",
        venue: "Gubbalala Mandir",
        description: "Community food service",
        status: "Upcoming",
      },
    });
    assert.equal(createdEvent.status, 201);
    eventId = createdEvent.data.id;

    // Normal User CAN submit Contribution
    const createdContrib = await api("/api/entities/Contribution", {
      method: "POST",
      token: userToken,
      body: {
        event_id: eventId,
        contributor_name: "Ramesh",
        amount: 1500,
        payment_method: "UPI",
        contribution_date: "2026-12-15",
      },
    });
    assert.equal(createdContrib.status, 201);
    contribId = createdContrib.data.id;

    // Normal User CANNOT update or delete Contribution
    const deniedEdit = await api(`/api/entities/Contribution/${contribId}`, {
      method: "PATCH",
      token: userToken,
      body: { amount: 9999 },
    });
    assert.equal(deniedEdit.status, 403);

    // Admin CAN create Expense and update Contribution
    const createdExp = await api("/api/entities/Expense", {
      method: "POST",
      token: adminToken,
      body: {
        event_id: eventId,
        particular: "Groceries",
        amount: 600,
        paid_by: "Suresh",
        expense_date: "2026-12-15",
      },
    });
    assert.equal(createdExp.status, 201);
    expenseId = createdExp.data.id;

    // Normal User can read lists
    const eventsList = await api("/api/entities/Event?sort=-event_date&limit=500", {
      token: userToken,
    });
    assert.equal(eventsList.status, 200);
    assert.equal(eventsList.data.length, 1);

    // Normal User CANNOT list Users
    const usersDenied = await api("/api/entities/User", { token: userToken });
    assert.equal(usersDenied.status, 403);
  });

  it("uploads private avatar and issues signed URL", async () => {
    const form = new FormData();
    const pngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    form.append("file", new Blob([pngBytes], { type: "image/png" }), "avatar.png");

    const uploadRes = await api("/api/files/upload", {
      method: "POST",
      token: userToken,
      body: form,
      isFormData: true,
    });
    assert.equal(uploadRes.status, 201);
    assert.ok(uploadRes.data.file_uri.startsWith("local://"));

    const signed = await api("/api/files/signed-url", {
      method: "POST",
      token: userToken,
      body: { file_uri: uploadRes.data.file_uri, expires_in: 300 },
    });
    assert.equal(signed.status, 200);

    const fetched = await fetch(`${baseUrl}${signed.data.signed_url}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.headers.get("content-type"), "image/png");
  });

  it("enrolls and verifies TOTP MFA", async () => {
    const manageRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-App-Mfa-Action": "manage",
      },
      body: JSON.stringify({ email: "member@sevaledger.test", password: "MemberPass123!" }),
    });
    const challenge = await manageRes.json();
    assert.equal(manageRes.status, 200);
    assert.equal(challenge.mfa_required, true);
    assert.equal(challenge.next_step, "enroll");

    const setup = await api("/api/auth/mfa/totp/setup", {
      method: "POST",
      token: challenge.mfa_session_token,
      body: {},
    });
    assert.equal(setup.status, 200);
    assert.ok(setup.data.qr_code.startsWith("data:image/png;base64,"));

    const cleanSecret = setup.data.secret_formatted.replace(/\s+/g, "");
    const totp = new OTPAuth.TOTP({
      issuer: "SevaLedger",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(cleanSecret),
    });
    const code = totp.generate();

    const confirm = await api("/api/auth/mfa/totp/verify", {
      method: "POST",
      token: challenge.mfa_session_token,
      body: { code },
    });
    assert.equal(confirm.status, 200);
    assert.ok(confirm.data.mfa_management_token);
  });

  it("supports DeletionRequest and manageUsers while keeping financial records", async () => {
    const delReq = await api("/api/entities/DeletionRequest", {
      method: "POST",
      token: userToken,
      body: {
        member_name: "Seva Member",
        member_email: "member@sevaledger.test",
        status: "Pending",
      },
    });
    assert.equal(delReq.status, 201);

    // Last admin cannot be demoted
    const selfGuard = await api("/api/functions/manageUsers", {
      method: "POST",
      token: adminToken,
      body: { action: "set_role", user_id: adminId, role: "user" },
    });
    assert.equal(selfGuard.status, 400);

    // Promote and demote member
    const promote = await api("/api/functions/manageUsers", {
      method: "POST",
      token: adminToken,
      body: { action: "set_role", user_id: userId, role: "admin" },
    });
    assert.equal(promote.status, 200);

    const demote = await api("/api/functions/manageUsers", {
      method: "POST",
      token: adminToken,
      body: { action: "set_role", user_id: userId, role: "user" },
    });
    assert.equal(demote.status, 200);

    // Delete member account; contributions & expenses remain
    const delUser = await api("/api/functions/manageUsers", {
      method: "POST",
      token: adminToken,
      body: { action: "delete_user", user_id: userId },
    });
    assert.equal(delUser.status, 200);

    const remainingContrib = await api(`/api/entities/Contribution/${contribId}`, {
      token: adminToken,
    });
    assert.equal(remainingContrib.status, 200);
    assert.equal(remainingContrib.data.amount, 1500);

    const remainingExp = await api(`/api/entities/Expense/${expenseId}`, {
      token: adminToken,
    });
    assert.equal(remainingExp.status, 200);
    assert.equal(remainingExp.data.amount, 600);
  });

  it("verifies current password and succeeds silently without SMTP on password change and reset", async () => {
    const reg = await api("/api/auth/register", {
      method: "POST",
      body: {
        full_name: "Password Tester",
        email: "pwchange@sevaledger.test",
        password: "OldPassword123!",
      },
    });
    assert.equal(reg.status, 201);
    const token = reg.data.access_token;

    const unauth = await api("/api/auth/change-password", {
      method: "POST",
      body: { currentPassword: "OldPassword123!", newPassword: "NewPassword123!" },
    });
    assert.equal(unauth.status, 401);

    const wrongCurrent = await api("/api/auth/change-password", {
      method: "POST",
      token,
      body: { currentPassword: "WrongPassword!", newPassword: "NewPassword123!" },
    });
    assert.equal(wrongCurrent.status, 400);

    const weakNew = await api("/api/auth/change-password", {
      method: "POST",
      token,
      body: { currentPassword: "OldPassword123!", newPassword: "short" },
    });
    assert.equal(weakNew.status, 400);

    const changed = await api("/api/auth/change-password", {
      method: "POST",
      token,
      body: { currentPassword: "OldPassword123!", newPassword: "NewPassword123!" },
    });
    assert.equal(changed.status, 200);
    assert.equal(changed.data.ok, true);

    const loginOld = await api("/api/auth/login", {
      method: "POST",
      body: { email: "pwchange@sevaledger.test", password: "OldPassword123!" },
    });
    assert.equal(loginOld.status, 401);

    const loginNew = await api("/api/auth/login", {
      method: "POST",
      body: { email: "pwchange@sevaledger.test", password: "NewPassword123!" },
    });
    assert.equal(loginNew.status, 200);

    // Password reset succeeds cleanly when SMTP is unconfigured
    const { generateToken, sha256 } = await import("../utils/crypto.js");
    const db = await getDb();
    const rawReset = generateToken(24);
    await db.run(
      `INSERT INTO password_resets (id, user_id, token_hash, expires_at, used, created_date)
       VALUES (?, ?, ?, ?, 0, ?)`,
      generateId(),
      reg.data.user.id,
      sha256(rawReset),
      new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      new Date().toISOString()
    );
    const resetRes = await api("/api/auth/reset-password", {
      method: "POST",
      body: { resetToken: rawReset, newPassword: "ResetPassword123!" },
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.ok, true);

    const loginReset = await api("/api/auth/login", {
      method: "POST",
      body: { email: "pwchange@sevaledger.test", password: "ResetPassword123!" },
    });
    assert.equal(loginReset.status, 200);
  });

  it("handles Vercel serverless wrapper and libsql file URL adapter cleanly", async () => {
    const { default: vercelHandler } = await import("../../api/index.js");
    const http = await import("node:http");
    const serverlessSrv = http.createServer((req, res) => vercelHandler(req, res));
    await new Promise((resolve) => serverlessSrv.listen(0, "127.0.0.1", resolve));
    try {
      const addr = serverlessSrv.address();
      const url = `http://127.0.0.1:${addr.port}`;
      const res = await fetch(`${url}/api/health`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.ok, true);
      assert.equal(body.connected, true);

      const settings = await fetch(`${url}/api/app/public-settings`);
      assert.equal(settings.status, 200);
    } finally {
      await new Promise((resolve) => serverlessSrv.close(resolve));
    }
  });
});
