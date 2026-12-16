import fs from "node:fs";
import path from "node:path";
import pg from "pg";

function readLocalEnv(filePath) {
  const values = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    values[match[1]] = value;
  }
  return values;
}

const root = path.resolve(import.meta.dirname, "..");
const localEnv = readLocalEnv(path.join(root, ".env.local"));
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || localEnv.DATABASE_URL || localEnv.POSTGRES_URL;
if (!connectionString) throw new Error("DATABASE_URL is not configured.");

const client = new pg.Client({
  connectionString,
  ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false },
});

try {
  await client.connect();
  await client.query(fs.readFileSync(path.join(root, "database.sql"), "utf8"));
  const { rows } = await client.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name LIKE 'contractor_%'
     ORDER BY table_name`,
  );
  console.log(`Contractor database migration complete: ${rows.map((row) => row.table_name).join(", ")}`);
} finally {
  await client.end();
}
