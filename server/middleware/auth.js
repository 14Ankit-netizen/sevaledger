import { config } from "../config.js";
import { getDb } from "../db/database.js";
import { sanitizeUser, sha256, verifySignedPayload } from "../utils/crypto.js";

export function extractToken(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token && token !== "null" && token !== "undefined") return token;
  }
  const cookieToken = req.cookies?.[config.cookieName];
  if (cookieToken) return cookieToken;
  return null;
}

export async function attachUser(req, _res, next) {
  req.user = null;
  req.sessionId = null;
  try {
    const token = extractToken(req);
    if (!token) return next();

    const decoded = verifySignedPayload(token);
    if (!decoded?.sid || !decoded?.uid) return next();

    const db = await getDb();
    const session = await db.get(
      "SELECT id, user_id, expires_at FROM sessions WHERE id = ? AND token_hash = ?",
      decoded.sid,
      sha256(token)
    );

    if (!session || new Date(session.expires_at).getTime() <= Date.now()) {
      return next();
    }

    const user = await db.get("SELECT * FROM users WHERE id = ?", session.user_id);
    if (!user) return next();

    req.user = sanitizeUser(user);
    req.sessionId = session.id;
    return next();
  } catch (err) {
    // Let unauthenticated public/health routes handle DB availability gracefully
    if (err?.status === 503) {
      req.authDbError = err;
      return next();
    }
    return next(err);
  }
}

export function requireAuth(req, res, next) {
  if (req.authDbError) {
    return res.status(req.authDbError.status || 503).json({
      error: req.authDbError.message,
    });
  }
  if (!config.jwtSecretConfigured) {
    return res.status(503).json({
      error: "Server authentication secret is not configured. Set JWT_SECRET in Environment Variables.",
    });
  }
  if (!req.user) {
    return res.status(401).json({
      error: "Authentication required",
      extra_data: { reason: "auth_required" },
    });
  }
  return next();
}

export function requireAdmin(req, res, next) {
  if (req.authDbError) {
    return res.status(req.authDbError.status || 503).json({
      error: req.authDbError.message,
    });
  }
  if (!req.user) {
    return res.status(401).json({
      error: "Authentication required",
      extra_data: { reason: "auth_required" },
    });
  }
  if (req.user.role !== "admin") {
    return res.status(403).json({
      error: "You do not have permission to access this feature.",
    });
  }
  return next();
}
