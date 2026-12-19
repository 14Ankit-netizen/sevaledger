import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { config } from "../config.js";
import { getDb } from "../db/database.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errorHandler.js";
import { generateId, requireSigningSecret } from "../utils/crypto.js";

const router = Router();

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "application/pdf",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new HttpError(400, "Unsupported file type. Upload a PNG, JPG, WebP, GIF, or PDF."));
      return;
    }
    cb(null, true);
  },
});

function signFileToken(fileId, expMs) {
  return crypto
    .createHmac("sha256", requireSigningSecret())
    .update(`${fileId}:${expMs}`)
    .digest("base64url");
}

function parseFileUri(fileUri) {
  if (!fileUri || typeof fileUri !== "string") return null;
  if (fileUri.startsWith("local://")) return fileUri.slice("local://".length);
  return fileUri;
}

router.post("/upload", requireAuth, upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "No file uploaded.");
    const id = generateId();
    const now = new Date().toISOString();
    let storageFilename = "";
    let fileData = null;

    if (!config.isServerless) {
      fs.mkdirSync(config.uploadDir, { recursive: true });
      const ext = path
        .extname(req.file.originalname || "")
        .replace(/[^a-zA-Z0-9.]/g, "")
        .slice(0, 12);
      storageFilename = `${id}${ext}`;
      fs.writeFileSync(path.join(config.uploadDir, storageFilename), req.file.buffer);
    } else {
      fileData = req.file.buffer.toString("base64");
    }

    const db = await getDb();
    await db.run(
      `INSERT INTO uploaded_files (id, owner_id, original_name, mime_type, size_bytes, storage_filename, file_data, created_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      req.user.id,
      req.file.originalname || "upload",
      req.file.mimetype,
      req.file.size,
      storageFilename,
      fileData,
      now
    );

    res.status(201).json({ file_uri: `local://${id}` });
  } catch (err) {
    next(err);
  }
});

router.post("/signed-url", requireAuth, async (req, res, next) => {
  try {
    const fileId = parseFileUri(req.body?.file_uri);
    if (!fileId) throw new HttpError(400, "file_uri is required");

    const db = await getDb();
    const row = await db.get("SELECT id FROM uploaded_files WHERE id = ?", fileId);
    if (!row) throw new HttpError(404, "File not found");

    const ttlSec = Math.min(Math.max(Number(req.body?.expires_in) || 3600, 60), 86400);
    const exp = Date.now() + ttlSec * 1000;
    const sig = signFileToken(fileId, exp);
    res.json({ signed_url: `/api/files/${encodeURIComponent(fileId)}?exp=${exp}&sig=${sig}` });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const fileId = req.params.id;
    const { exp, sig } = req.query;

    let authorized = Boolean(req.user);
    if (exp && sig && config.jwtSecretConfigured) {
      const expNum = Number(exp);
      const expected = signFileToken(fileId, expNum);
      const a = Buffer.from(String(sig));
      const b = Buffer.from(expected);
      if (expNum > Date.now() && a.length === b.length && crypto.timingSafeEqual(a, b)) {
        authorized = true;
      }
    }
    if (!authorized) throw new HttpError(401, "Unauthorized file access");

    const db = await getDb();
    const row = await db.get("SELECT * FROM uploaded_files WHERE id = ?", fileId);
    if (!row) throw new HttpError(404, "File not found");

    res.setHeader("Content-Type", row.mime_type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=300");

    if (row.file_data) {
      return res.send(Buffer.from(row.file_data, "base64"));
    }

    const fullPath = path.resolve(config.uploadDir, row.storage_filename);
    if (!fullPath.startsWith(path.resolve(config.uploadDir)) || !fs.existsSync(fullPath)) {
      throw new HttpError(404, "File missing from storage");
    }
    return res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
});

export default router;
