import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { config } from "../config.js";
import { runMigrations } from "./schema.js";

let dbInstance = null;

/**
 * Returns the shared SQLite DatabaseSync connection, initializing tables on first open.
 */
export function getDb(customPath) {
  if (dbInstance && !customPath) return dbInstance;

  const targetPath = customPath || config.databasePath;
  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  runMigrations(db);

  if (!customPath) {
    dbInstance = db;
  }
  return db;
}

export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
