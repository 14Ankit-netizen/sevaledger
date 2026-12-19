import { config } from "../config.js";
import { closeDb, initDb } from "./database.js";

await initDb();
await closeDb();

if (config.dbDriver === "sqlite") {
  console.log(`SQLite database initialized at ${config.databasePath}`);
} else {
  console.log(`Database initialized (${config.dbDriver})`);
}
