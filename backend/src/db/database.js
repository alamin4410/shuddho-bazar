import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbFile = process.env.DATABASE_PATH
  ? path.resolve(__dirname, "..", "..", process.env.DATABASE_PATH)
  : path.resolve(__dirname, "..", "..", "..", "database", "shuddho_bazar.db");
const schemaFile = path.resolve(__dirname, "..", "..", "..", "database", "schema.sql");

export const db = new DatabaseSync(dbFile);
db.exec(fs.readFileSync(schemaFile, "utf8"));
