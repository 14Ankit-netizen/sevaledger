import { Router } from "express";
import { getDb } from "../db/database.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errorHandler.js";
import { generateId, sanitizeUser } from "../utils/crypto.js";

const router = Router();
router.use(requireAuth);

const ENTITY_CONFIG = {
  Event: {
    table: "events",
    columns: ["event_name", "event_date", "venue", "description", "status"],
    required: ["event_name", "event_date", "venue", "status"],
    enums: { status: ["Upcoming", "Completed"] },
    defaults: { description: "", status: "Upcoming" },
    sortable: new Set(["event_name", "event_date", "venue", "status", "created_date", "updated_date"]),
    rls: { read: "any", create: "admin", update: "admin", delete: "admin" },
  },
  Contribution: {
    table: "contributions",
    columns: ["event_id", "contributor_name", "amount", "remarks", "payment_method", "contribution_date"],
    required: ["event_id", "contributor_name", "amount", "payment_method", "contribution_date"],
    enums: { payment_method: ["Cash", "Bank Transfer", "UPI", "Other"] },
    defaults: { amount: 0, remarks: "", payment_method: "Cash" },
    numbers: new Set(["amount"]),
    sortable: new Set(["contributor_name", "amount", "payment_method", "contribution_date", "created_date"]),
    rls: { read: "any", create: "any", update: "admin", delete: "admin" },
  },
  Expense: {
    table: "expenses",
    columns: ["event_id", "particular", "amount", "paid_by", "expense_date"],
    required: ["event_id", "particular", "amount", "paid_by", "expense_date"],
    defaults: { amount: 0 },
    numbers: new Set(["amount"]),
    sortable: new Set(["particular", "amount", "paid_by", "expense_date", "created_date"]),
    rls: { read: "any", create: "admin", update: "admin", delete: "admin" },
  },
  DeletionRequest: {
    table: "deletion_requests",
    columns: ["member_name", "member_email", "status"],
    required: ["member_email", "status"],
    enums: { status: ["Pending", "Completed", "Withdrawn"] },
    defaults: { member_name: "", status: "Pending" },
    sortable: new Set(["status", "created_date", "updated_date"]),
    rls: { read: "owner_or_admin", create: "any", update: "admin", delete: "owner_or_admin" },
  },
  User: {
    table: "users",
    columns: ["display_name", "avatar_uri", "role"],
    sortable: new Set(["email", "role", "created_date", "updated_date"]),
    rls: { read: "admin", create: "none", update: "none", delete: "none" },
  },
};

function getConfig(entityName) {
  const cfg = ENTITY_CONFIG[entityName];
  if (!cfg) throw new HttpError(404, `Unknown entity: ${entityName}`);
  return cfg;
}

function checkPermission(rule, user, row = null) {
  if (rule === "none") throw new HttpError(403, "Operation not allowed on this entity.");
  if (rule === "any") return;
  if (rule === "admin") {
    if (user.role !== "admin") {
      throw new HttpError(403, "You do not have permission to perform this action.");
    }
    return;
  }
  if (rule === "owner_or_admin") {
    if (user.role === "admin") return;
    if (row && row.created_by_id === user.id) return;
    if (!row) return;
    throw new HttpError(403, "You do not have permission to access this record.");
  }
}

function parseOrderBy(sortParam, cfg) {
  if (!sortParam || typeof sortParam !== "string") {
    return "ORDER BY created_date DESC";
  }
  const desc = sortParam.startsWith("-");
  const field = desc ? sortParam.slice(1) : sortParam;
  if (!cfg.sortable.has(field)) {
    return "ORDER BY created_date DESC";
  }
  return `ORDER BY ${field} ${desc ? "DESC" : "ASC"}`;
}

function parseFilter(filterRaw) {
  if (!filterRaw) return {};
  try {
    const parsed = JSON.parse(String(filterRaw));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    throw new HttpError(400, "Invalid filter JSON");
  }
}

function validateAndPick(cfg, body, isUpdate = false) {
  const data = {};
  for (const col of cfg.columns) {
    if (Object.prototype.hasOwnProperty.call(body, col)) {
      let val = body[col];
      if (cfg.numbers?.has(col)) {
        val = Number(val);
        if (!Number.isFinite(val) || val < 0) {
          throw new HttpError(400, `${col} must be a non-negative number`);
        }
      } else if (val !== null && val !== undefined) {
        val = String(val);
      }
      if (cfg.enums?.[col] && !cfg.enums[col].includes(val)) {
        throw new HttpError(400, `Invalid ${col}: must be one of ${cfg.enums[col].join(", ")}`);
      }
      data[col] = val;
    } else if (!isUpdate && Object.prototype.hasOwnProperty.call(cfg.defaults || {}, col)) {
      data[col] = cfg.defaults[col];
    }
  }

  if (!isUpdate) {
    for (const reqField of cfg.required || []) {
      const val = data[reqField];
      if (val === undefined || val === null || val === "") {
        throw new HttpError(400, `${reqField} is required`);
      }
    }
  }
  return data;
}

// List / filter records
router.get("/:entity", async (req, res, next) => {
  try {
    const entityName = req.params.entity;
    const cfg = getConfig(entityName);
    checkPermission(cfg.rls.read, req.user);

    const filter = parseFilter(req.query.filter);
    const limit = Math.min(Math.max(Number(req.query.limit) || 1000, 1), 5000);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const orderBy = parseOrderBy(req.query.sort, cfg);

    const allowedFilterCols = new Set([...cfg.columns, "id", "created_by_id", "role"]);
    const whereClauses = [];
    const params = [];

    if (cfg.rls.read === "owner_or_admin" && req.user.role !== "admin") {
      whereClauses.push("created_by_id = ?");
      params.push(req.user.id);
    }

    for (const [key, value] of Object.entries(filter)) {
      if (!allowedFilterCols.has(key)) continue;
      if (value === null) {
        whereClauses.push(`${key} IS NULL`);
      } else {
        whereClauses.push(`${key} = ?`);
        params.push(value);
      }
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";
    const sql = `SELECT * FROM ${cfg.table} ${whereSql} ${orderBy} LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const db = await getDb();
    const rows = await db.all(sql, ...params);
    const result = entityName === "User" ? rows.map(sanitizeUser) : rows;
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Get single record
router.get("/:entity/:id", async (req, res, next) => {
  try {
    const entityName = req.params.entity;
    const cfg = getConfig(entityName);
    const db = await getDb();
    const row = await db.get(`SELECT * FROM ${cfg.table} WHERE id = ?`, req.params.id);
    if (!row) throw new HttpError(404, `${entityName} not found`);
    checkPermission(cfg.rls.read, req.user, row);
    res.json(entityName === "User" ? sanitizeUser(row) : row);
  } catch (err) {
    next(err);
  }
});

// Create record
router.post("/:entity", async (req, res, next) => {
  try {
    const entityName = req.params.entity;
    const cfg = getConfig(entityName);
    checkPermission(cfg.rls.create, req.user);

    const data = validateAndPick(cfg, req.body || {}, false);
    const db = await getDb();

    if ((entityName === "Contribution" || entityName === "Expense") && data.event_id) {
      const ev = await db.get("SELECT id FROM events WHERE id = ?", data.event_id);
      if (!ev) throw new HttpError(400, "Selected event does not exist.");
    }

    const id = generateId();
    const now = new Date().toISOString();
    const cols = [...Object.keys(data), "id", "created_by_id", "created_date", "updated_date"];
    const vals = [...Object.values(data), id, req.user.id, now, now];
    const placeholders = cols.map(() => "?").join(", ");

    await db.run(
      `INSERT INTO ${cfg.table} (${cols.join(", ")}) VALUES (${placeholders})`,
      ...vals
    );
    const created = await db.get(`SELECT * FROM ${cfg.table} WHERE id = ?`, id);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Update record
async function handleUpdate(req, res, next) {
  try {
    const entityName = req.params.entity;
    const cfg = getConfig(entityName);
    const db = await getDb();
    const existing = await db.get(`SELECT * FROM ${cfg.table} WHERE id = ?`, req.params.id);
    if (!existing) throw new HttpError(404, `${entityName} not found`);

    checkPermission(cfg.rls.update, req.user, existing);
    const data = validateAndPick(cfg, req.body || {}, true);

    if ((entityName === "Contribution" || entityName === "Expense") && data.event_id) {
      const ev = await db.get("SELECT id FROM events WHERE id = ?", data.event_id);
      if (!ev) throw new HttpError(400, "Selected event does not exist.");
    }

    const entries = Object.entries(data);
    if (entries.length === 0) {
      return res.json(existing);
    }

    const now = new Date().toISOString();
    const sets = [...entries.map(([k]) => `${k} = ?`), "updated_date = ?"];
    const vals = [...entries.map(([, v]) => v), now, req.params.id];

    await db.run(`UPDATE ${cfg.table} SET ${sets.join(", ")} WHERE id = ?`, ...vals);
    const updated = await db.get(`SELECT * FROM ${cfg.table} WHERE id = ?`, req.params.id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

router.patch("/:entity/:id", handleUpdate);
router.put("/:entity/:id", handleUpdate);

// Delete record
router.delete("/:entity/:id", async (req, res, next) => {
  try {
    const entityName = req.params.entity;
    const cfg = getConfig(entityName);
    const db = await getDb();
    const existing = await db.get(`SELECT * FROM ${cfg.table} WHERE id = ?`, req.params.id);
    if (!existing) throw new HttpError(404, `${entityName} not found`);

    checkPermission(cfg.rls.delete, req.user, existing);
    await db.run(`DELETE FROM ${cfg.table} WHERE id = ?`, req.params.id);
    res.json({ ok: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
