import fs from "node:fs";
import path from "node:path";
import { createClient as createLibsqlClient } from "@libsql/client/web";
import { config } from "../config.js";
import { HttpError } from "../middleware/errorHandler.js";
import { runMigrations } from "./schema.js";

let sharedDbPromise = null;
let sharedDbInstance = null;

export function toPgSql(sql) {
  let index = 0;
  let inSingleQuote = false;
  let out = "";
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== "\\") {
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === "?" && !inSingleQuote) {
      index += 1;
      out += `$${index}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function normalizeLibsqlRows(result) {
  const cols = result.columns || [];
  return (result.rows || []).map((row) => {
    const obj = {};
    for (let i = 0; i < cols.length; i++) {
      obj[cols[i]] = row[i] ?? row[cols[i]];
    }
    return obj;
  });
}

async function createSqliteAdapter(targetPath) {
  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const { DatabaseSync } = await import("node:sqlite");
  const raw = new DatabaseSync(targetPath);
  raw.exec("PRAGMA journal_mode = WAL;");
  raw.exec("PRAGMA foreign_keys = ON;");

  const adapter = {
    driver: "sqlite",
    async get(sql, ...params) {
      return raw.prepare(sql).get(...params) || null;
    },
    async all(sql, ...params) {
      return raw.prepare(sql).all(...params);
    },
    async run(sql, ...params) {
      const info = raw.prepare(sql).run(...params);
      return { changes: Number(info?.changes || 0) };
    },
    async exec(sql) {
      raw.exec(sql);
    },
    async close() {
      raw.close();
    },
  };

  await runMigrations(adapter);
  return adapter;
}

async function createLibsqlAdapter(url, authToken) {
  const client = createLibsqlClient({
    url,
    authToken: authToken || undefined,
  });

  const adapter = {
    driver: "libsql",
    async get(sql, ...params) {
      const res = await client.execute({ sql, args: params });
      const rows = normalizeLibsqlRows(res);
      return rows[0] || null;
    },
    async all(sql, ...params) {
      const res = await client.execute({ sql, args: params });
      return normalizeLibsqlRows(res);
    },
    async run(sql, ...params) {
      const res = await client.execute({ sql, args: params });
      return { changes: Number(res?.rowsAffected || 0) };
    },
    async exec(sql) {
      await client.execute(sql);
    },
    async execBatch(statements) {
      await client.batch(statements, "write");
    },
    async close() {
      client.close();
    },
  };

  await adapter.exec("PRAGMA foreign_keys = ON;");
  await runMigrations(adapter);
  return adapter;
}

async function createPostgresAdapter(connectionString) {
  const pgMod = await import("pg");
  const Pool = pgMod.Pool || pgMod.default?.Pool;
  const needsSsl =
    !/localhost|127\.0\.0\.1/.test(connectionString) &&
    !/sslmode=disable/i.test(connectionString);

  const pool = new Pool({
    connectionString,
    max: config.isServerless ? 3 : 10,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });

  const adapter = {
    driver: "postgres",
    async get(sql, ...params) {
      const res = await pool.query(toPgSql(sql), params);
      return res.rows[0] || null;
    },
    async all(sql, ...params) {
      const res = await pool.query(toPgSql(sql), params);
      return res.rows;
    },
    async run(sql, ...params) {
      const res = await pool.query(toPgSql(sql), params);
      return { changes: Number(res.rowCount || 0) };
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async close() {
      await pool.end();
    },
  };

  await runMigrations(adapter);
  return adapter;
}

export async function createDbAdapterForUrl(url, authToken = "") {
  if (/^postgres(ql)?:\/\//i.test(url)) {
    return createPostgresAdapter(url);
  }
  if (/^(libsql|https?):\/\//i.test(url)) {
    return createLibsqlAdapter(url, authToken);
  }
  const filePath = url.startsWith("file:") ? url.slice("file:".length) : url;
  return createSqliteAdapter(filePath);
}

/**
 * Returns the initialized database adapter for the configured driver
 * (local node:sqlite, Turso/libSQL, or PostgreSQL).
 */
export async function getDb(customPath) {
  if (customPath) {
    return createSqliteAdapter(customPath);
  }
  if (sharedDbInstance) return sharedDbInstance;

  if (config.dbDriver === "unconfigured") {
    throw new HttpError(
      503,
      "Production database is not configured. Set TURSO_DATABASE_URL (or DATABASE_URL / POSTGRES_URL) in Vercel Environment Variables."
    );
  }

  if (!sharedDbPromise) {
    sharedDbPromise = (async () => {
      if (config.dbDriver === "postgres") {
        sharedDbInstance = await createPostgresAdapter(config.databaseUrl);
      } else if (config.dbDriver === "libsql") {
        sharedDbInstance = await createLibsqlAdapter(config.databaseUrl, config.databaseAuthToken);
      } else {
        sharedDbInstance = await createSqliteAdapter(config.databasePath);
      }
      return sharedDbInstance;
    })().catch((err) => {
      sharedDbPromise = null;
      throw err;
    });
  }

  return sharedDbPromise;
}

export async function initDb() {
  return getDb();
}

export async function closeDb() {
  if (sharedDbInstance) {
    await sharedDbInstance.close();
    sharedDbInstance = null;
    sharedDbPromise = null;
  }
}
