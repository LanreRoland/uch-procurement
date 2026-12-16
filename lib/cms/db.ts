import { Pool } from "pg";

let pool: Pool | null = null;

export function hasDatabaseConfig() {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

export function getPool() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;

  if (!connectionString) {
    throw new Error("PostgreSQL is not configured. Set DATABASE_URL in the environment.");
  }

  if (!pool) {
    const isLocal = connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
    const secureConnectionString = new URL(connectionString);
    if (!isLocal) secureConnectionString.searchParams.set("sslmode", "verify-full");
    pool = new Pool({
      connectionString: secureConnectionString.toString(),
      ssl: isLocal ? false : undefined,
      // Fail fast when the remote database is unreachable so public pages can
      // render their empty-state content instead of hanging for a minute.
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: 10,
    });
  }

  return pool;
}

export async function query<T>(text: string, values: unknown[] = []) {
  const result = await getPool().query<T>(text, values);
  return result;
}
