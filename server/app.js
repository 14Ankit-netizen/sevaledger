import fs from "node:fs";
import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { config, ROOT_DIR } from "./config.js";
import { getDb } from "./db/database.js";
import { attachUser } from "./middleware/auth.js";
import { errorHandler, requestLogger } from "./middleware/errorHandler.js";
import authRouter from "./routes/auth.js";
import entitiesRouter from "./routes/entities.js";
import functionsRouter from "./routes/functions.js";
import filesRouter from "./routes/files.js";

export function createApp() {
  getDb();

  const app = express();
  app.set("trust proxy", 1);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, "");
        return callback(null, config.corsOrigins.includes(normalized));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use(requestLogger);
  app.use(attachUser);

  app.get("/api/health", (_req, res) => {
    try {
      const db = getDb();
      db.prepare("SELECT 1 AS ok").get();
      const { count } = db.prepare("SELECT COUNT(*) AS count FROM users").get();
      res.json({ ok: true, database: "sqlite", connected: true, hasUsers: count > 0 });
    } catch (err) {
      res.status(503).json({ ok: false, database: "sqlite", connected: false, error: err.message });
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

  // Serve built frontend in production
  const distDir = path.join(ROOT_DIR, "dist");
  if (fs.existsSync(distDir)) {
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
