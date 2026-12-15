import { getDb, closeDb } from "./database.js";
import { generateId, hashPassword } from "../utils/crypto.js";

const [, , emailArg, passwordArg, ...nameParts] = process.argv;
const email = (emailArg || process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
const password = passwordArg || process.env.SEED_ADMIN_PASSWORD || "";
const fullName = (nameParts.join(" ") || process.env.SEED_ADMIN_NAME || "Administrator").trim();

if (!email || !password) {
  console.error("Usage: npm run create-admin -- <email> <password> [full_name]");
  process.exit(1);
}

if (password.length < 8) {
  console.error("Password must be at least 8 characters long.");
  process.exit(1);
}

const db = getDb();
const now = new Date().toISOString();
const existing = db.prepare("SELECT id, role FROM users WHERE email = ?").get(email);
const passwordHash = await hashPassword(password);

if (existing) {
  db.prepare(
    "UPDATE users SET role = 'admin', password_hash = ?, full_name = CASE WHEN full_name = '' THEN ? ELSE full_name END, display_name = CASE WHEN display_name = '' THEN ? ELSE display_name END, email_verified = 1, updated_date = ? WHERE id = ?"
  ).run(passwordHash, fullName, fullName, now, existing.id);
  console.log(`Updated existing account ${email} to Admin.`);
} else {
  const id = generateId();
  db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, display_name, role, avatar_uri, email_verified, created_date, updated_date)
     VALUES (?, ?, ?, ?, ?, 'admin', '', 1, ?, ?)`
  ).run(id, email, passwordHash, fullName, fullName, now, now);
  console.log(`Created Admin account: ${email}`);
}

closeDb();
