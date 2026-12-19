import fs from "node:fs";
import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { config, ROOT_DIR } from "./config.js";
import { getDb, initDb } from "./db/database.js";
import { attachUser } from "./middleware/auth.js";
import { errorHandler, requestLogger } from "./middleware/errorHandler.js";
import authRouter from "./routes/auth.js";
import entitiesRouter from "./routes/entities.js";
import functionsRouter from "./routes/functions.js";
import filesRouter from "./routes/files.js";

export async function createApp() {
  try {
    await initDb();
  } catch (err) {
    if (!config.isServerless) {
      throw err;
    }
    console.error("[Database Init Notice]", err.message);
  }

  const app = express();
  app.set("trust proxy", 1);

  app.use((req, res, next) => {
    const host = req.get("host");
    const proto = (req.get("x-forwarded-proto") || req.protocol || "https").split(",")[0].trim();
    const selfOrigin = host ? `${proto}://${host}` : null;

    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, "");
        if (normalized === selfOrigin || config.corsOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })(req, res, next);
  });

  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use(requestLogger);
  app.use(attachUser);

  app.get("/api/health", async (_req, res) => {
    try {
      if (!config.jwtSecretConfigured) {
        return res.status(503).json({
          ok: false,
          database: config.dbDriver,
          connected: false,
          error: "JWT_SECRET is not configured in Environment Variables.",
        });
      }
      const db = await getDb();
      await db.get("SELECT 1 AS ok");
      const countRow = await db.get("SELECT COUNT(*) AS count FROM users");
      return res.json({
        ok: true,
        database: db.driver,
        connected: true,
        hasUsers: Number(countRow?.count || 0) > 0,
      });
    } catch (err) {
      return res.status(err?.status || 503).json({
        ok: false,
        database: config.dbDriver,
        connected: false,
        error: err.message,
      });
    }
  });

  app.get("/api/app/public-settings", (_req, res) => {
    res.json({
      id: "local",
      name: config.appName,
      public_settings: { auth_required: false },
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/entities", entitiesRouter);
  app.use("/api/functions", functionsRouter);
  app.use("/api/files", filesRouter);

  // Serve built frontend when running as a standalone Node server (not on Vercel CDN)
  const distDir = path.join(ROOT_DIR, "dist");
  if (!config.isVercel && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
      return res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  app.use(errorHandler);
  return app;
}
