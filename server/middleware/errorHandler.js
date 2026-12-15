export class HttpError extends Error {
  constructor(status, message, extraData = undefined) {
    super(message);
    this.status = status;
    this.extraData = extraData;
  }
}

export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on("finish", () => {
    if (req.path.startsWith("/api")) {
      const ms = Date.now() - start;
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
    }
  });
  next();
}

export function errorHandler(err, _req, res, _next) {
  const status = err.status || err.statusCode || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message || "Unexpected error";

  if (status >= 500) {
    console.error("[Server Error]", err);
  }

  const body = { error: message, detail: message };
  if (err.extraData) {
    body.extra_data = err.extraData;
  }
  res.status(status).json(body);
}
