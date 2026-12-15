import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { config } from "../config.js";
import { getDb } from "../db/database.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errorHandler.js";
import { generateId } from "../utils/crypto.js";

const router = Router();
fs.mkdirSync(config.uploadDir, { recursive: true });

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "application/pdf",
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12);
      cb(null, `${generateId()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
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
    .createHmac("sha256", config.jwtSecret)
    .update(`${fileId}:${expMs}`)
    .digest("base64url");
}

function parseFileUri(fileUri) {
  if (!fileUri || typeof fileUri !== "string") return null;
  if (fileUri.startsWith("local://")) return fileUri.slice("local://".length);
  return fileUri;
}

router.post("/upload", requireAuth, upload.single("file"), (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "No file uploaded.");
    const id = generateId();
    const now = new Date().toISOString();
    getDb()
      .prepare(
        `INSERT INTO uploaded_files (id, owner_id, original_name, mime_type, size_bytes, storage_filename, created_date)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        req.user.id,
        req.file.originalname || "upload",
        req.file.mimetype,
        req.file.size,
        req.file.filename,
        now
      );

    res.status(201).json({ file_uri: `local://${id}` });
  } catch (err) {
    next(err);
  }
});

router.post("/signed-url", requireAuth, (req, res, next) => {
  try {
    const fileId = parseFileUri(req.body?.file_uri);
    if (!fileId) throw new HttpError(400, "file_uri is required");

    const row = getDb().prepare("SELECT id FROM uploaded_files WHERE id = ?").get(fileId);
    if (!row) throw new HttpError(404, "File not found");

    const ttlSec = Math.min(Math.max(Number(req.body?.expires_in) || 3600, 60), 86400);
    const exp = Date.now() + ttlSec * 1000;
    const sig = signFileToken(fileId, exp);
    res.json({ signed_url: `/api/files/${encodeURIComponent(fileId)}?exp=${exp}&sig=${sig}` });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", (req, res, next) => {
  try {
    const fileId = req.params.id;
    const { exp, sig } = req.query;

    let authorized = Boolean(req.user);
    if (exp && sig) {
      const expNum = Number(exp);
      const expected = signFileToken(fileId, expNum);
      const a = Buffer.from(String(sig));
      const b = Buffer.from(expected);
      if (expNum > Date.now() && a.length === b.length && crypto.timingSafeEqual(a, b)) {
        authorized = true;
      }
    }
    if (!authorized) throw new HttpError(401, "Unauthorized file access");

    const row = getDb().prepare("SELECT * FROM uploaded_files WHERE id = ?").get(fileId);
    if (!row) throw new HttpError(404, "File not found");

    const fullPath = path.resolve(config.uploadDir, row.storage_filename);
    if (!fullPath.startsWith(path.resolve(config.uploadDir)) || !fs.existsSync(fullPath)) {
      throw new HttpError(404, "File missing from storage");
    }

    res.setHeader("Content-Type", row.mime_type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=300");
    res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
});

export default router;
