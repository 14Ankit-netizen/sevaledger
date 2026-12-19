import { config } from "./config.js";
import { createApp } from "./app.js";
import { closeDb } from "./db/database.js";

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log(`${config.appName} API server listening on http://${config.host}:${config.port}`);
  console.log(`SQLite database: ${config.databasePath}`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(
      `Port ${config.port} is already in use. Stop the process using it or set a different PORT in .env.`
    );
  } else {
    console.error("Server error:", err.message);
  }
  closeDb();
  process.exit(1);
});

function shutdown() {
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
