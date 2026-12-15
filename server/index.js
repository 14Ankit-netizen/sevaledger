import { config } from "./config.js";
import { createApp } from "./app.js";

const app = createApp();

app.listen(config.port, () => {
  console.log(`${config.appName} API server listening on http://localhost:${config.port}`);
  console.log(`SQLite database: ${config.databasePath}`);
});
