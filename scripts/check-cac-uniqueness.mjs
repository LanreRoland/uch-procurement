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
const isLocal = connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
const secureConnectionString = new URL(connectionString);
if (!isLocal) secureConnectionString.searchParams.set("sslmode", "verify-full");
const client = new pg.Client({ connectionString: secureConnectionString.toString(), ssl: isLocal ? false : undefined });

await client.connect();
try {
  const result = await client.query(`
    SELECT count(*)::int AS duplicate_group_count
    FROM (
      SELECT regexp_replace(upper(cac_number), '[^A-Z0-9]', '', 'g') AS canonical_cac
      FROM contractor_profiles
      GROUP BY canonical_cac
      HAVING count(*) > 1
    ) duplicates
  `);
  const duplicateGroups = result.rows[0]?.duplicate_group_count || 0;
  console.log(JSON.stringify({ duplicateGroups, unique: duplicateGroups === 0 }));
  if (duplicateGroups > 0) process.exitCode = 2;
} finally {
  await client.end();
}
