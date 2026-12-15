import { config } from "../config.js";
import { getDb, closeDb } from "./database.js";

getDb();
closeDb();
console.log(`SQLite database initialized at ${config.databasePath}`);
