import fs from "node:fs/promises";
import pg from "pg";

const envFile = process.argv[2] || ".env.local";
const envText = await fs.readFile(envFile, "utf8").catch(() => "");
for (const line of envText.split(/\r?\n/)) {
  const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
}

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString) throw new Error("DATABASE_URL or POSTGRES_URL is required.");
const sql = await fs.readFile("database.sql", "utf8");
const isLocal = connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
const secureConnectionString = new URL(connectionString);
if (!isLocal) secureConnectionString.searchParams.set("sslmode", "verify-full");
const client = new pg.Client({ connectionString: secureConnectionString.toString(), ssl: isLocal ? false : undefined });
await client.connect();
try {
  await client.query(sql);
  console.log("Procurement schema is ready.");
} finally {
  await client.end();
}
