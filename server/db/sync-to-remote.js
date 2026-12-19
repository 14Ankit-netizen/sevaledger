import fs from "node:fs";
import path from "node:path";
import { config, ROOT_DIR } from "../config.js";
import { createDbAdapterForUrl } from "./database.js";

const localPath = path.resolve(ROOT_DIR, process.env.LOCAL_DATABASE_PATH || "./app.db");
const remoteUrl = (
  process.argv[2] ||
  config.databaseUrl ||
  process.env.TURSO_DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.DATABASE_URL ||
  ""
).trim();
const remoteToken = (process.argv[3] || config.databaseAuthToken || "").trim();

if (!remoteUrl) {
  console.error(
    "Provide TURSO_DATABASE_URL / POSTGRES_URL / DATABASE_URL in .env or as CLI argument:\n" +
      "  npm run db:sync-remote -- <remote_database_url> [auth_token]"
  );
  process.exit(1);
}

if (!fs.existsSync(localPath)) {
  console.error(`Local SQLite file not found at ${localPath}`);
  process.exit(1);
}

const localDb = await createDbAdapterForUrl(localPath);
const remoteDb = await createDbAdapterForUrl(remoteUrl, remoteToken);

async function copyTable(table, columns) {
  const rows = await localDb.all(`SELECT ${columns.join(", ")} FROM ${table}`);
  let inserted = 0;
  const placeholders = columns.map(() => "?").join(", ");
  const sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders}) ON CONFLICT(id) DO NOTHING`;
  for (const row of rows) {
    const vals = columns.map((c) => row[c] ?? null);
    const res = await remoteDb.run(sql, ...vals);
    if (res.changes > 0) inserted += 1;
  }
  console.log(`${table}: ${rows.length} local, ${inserted} newly synced`);
}

try {
  await copyTable("users", [
    "id",
    "email",
    "password_hash",
    "full_name",
    "display_name",
    "role",
    "avatar_uri",
    "email_verified",
    "mfa_totp_enabled",
    "mfa_totp_secret",
    "mfa_sms_enabled",
    "mfa_phone",
    "created_date",
    "updated_date",
  ]);
  await copyTable("events", [
    "id",
    "event_name",
    "event_date",
    "venue",
    "description",
    "status",
    "created_by_id",
    "created_date",
    "updated_date",
  ]);
  await copyTable("contributions", [
    "id",
    "event_id",
    "contributor_name",
    "amount",
    "remarks",
    "payment_method",
    "contribution_date",
    "created_by_id",
    "created_date",
    "updated_date",
  ]);
  await copyTable("expenses", [
    "id",
    "event_id",
    "particular",
    "amount",
    "paid_by",
    "expense_date",
    "created_by_id",
    "created_date",
    "updated_date",
  ]);
  await copyTable("deletion_requests", [
    "id",
    "member_name",
    "member_email",
    "status",
    "created_by_id",
    "created_date",
    "updated_date",
  ]);
  await copyTable("uploaded_files", [
    "id",
    "owner_id",
    "original_name",
    "mime_type",
    "size_bytes",
    "storage_filename",
    "file_data",
    "created_date",
  ]);
  console.log(`Remote sync complete (${remoteDb.driver}).`);
} finally {
  await localDb.close();
  await remoteDb.close();
}
