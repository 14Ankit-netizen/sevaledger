import { Router } from "express";
import { getDb } from "../db/database.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
const ROLES = ["admin", "user"];

/**
 * Migrated from base44/functions/manageUsers/entry.ts.
 * Admin-only user role updates and account deletion (financial records remain untouched).
 */
router.post("/manageUsers", requireAdmin, (req, res) => {
  const { action, user_id: userId, role } = req.body || {};
  if (!action || !userId) {
    return res.status(400).json({ error: "action and user_id are required" });
  }
  if (userId === req.user.id) {
    return res.status(400).json({ error: "You cannot change or remove your own account here." });
  }

  const db = getDb();
  const target = db.prepare("SELECT id, role FROM users WHERE id = ?").get(userId);
  if (!target) {
    return res.status(404).json({ error: "Member not found" });
  }

  if (action === "set_role") {
    if (!ROLES.includes(role)) {
      return res.status(400).json({ error: "role must be admin or user" });
    }
    if (target.role === role) {
      return res.json({ ok: true, role });
    }
    if (target.role === "admin") {
      const { count } = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").get();
      if (count <= 1) {
        return res.status(400).json({ error: "At least one Admin must remain." });
      }
    }
    db.prepare("UPDATE users SET role = ?, updated_date = ? WHERE id = ?").run(
      role,
      new Date().toISOString(),
      userId
    );
    return res.json({ ok: true, role });
  }

  if (action === "delete_user") {
    if (target.role === "admin") {
      return res.status(400).json({ error: "Admin accounts are protected." });
    }
    // Removes only the login account and sessions; events, contributions and expenses stay.
    db.prepare("DELETE FROM users WHERE id = ?").run(userId);
    return res.json({ ok: true });
  }

  return res.status(400).json({ error: "Unknown action" });
});

export default router;
