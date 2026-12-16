import { createHash } from "crypto";
import { headers } from "next/headers";
import { getPool } from "@/lib/cms/db";

export class RateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("Too many attempts. Please wait before trying again.");
    this.name = "RateLimitError";
  }
}

function hashKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function requestAddress() {
  const requestHeaders = await headers();
  return (
    requestHeaders.get("x-vercel-forwarded-for") ||
    requestHeaders.get("x-forwarded-for")?.split(",")[0] ||
    requestHeaders.get("x-real-ip") ||
    "unknown"
  ).trim().slice(0, 128);
}

async function requestKey(identifier?: string) {
  const address = await requestAddress();
  const normalizedIdentifier = identifier?.trim().toLowerCase().slice(0, 254) || "anonymous";
  return hashKey(`${address}:${normalizedIdentifier}`);
}

export async function enforceAuthRateLimit(input: {
  action: string;
  identifier?: string;
  maximumAttempts: number;
  windowSeconds: number;
  blockSeconds: number;
}) {
  const keyHash = await requestKey(input.identifier);
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO auth_rate_limits (action, key_hash)
       VALUES ($1, $2)
       ON CONFLICT (action, key_hash) DO NOTHING`,
      [input.action, keyHash],
    );
    const result = await client.query<{
      attempt_count: number;
      window_started_at: string;
      blocked_until: string | null;
    }>(
      `SELECT attempt_count, window_started_at, blocked_until
       FROM auth_rate_limits
       WHERE action = $1 AND key_hash = $2
       FOR UPDATE`,
      [input.action, keyHash],
    );
    const record = result.rows[0];
    const now = Date.now();
    const blockedUntil = record.blocked_until ? new Date(record.blocked_until).getTime() : 0;
    if (blockedUntil > now) {
      await client.query("COMMIT");
      throw new RateLimitError(Math.max(1, Math.ceil((blockedUntil - now) / 1000)));
    }

    const windowExpired = now - new Date(record.window_started_at).getTime() >= input.windowSeconds * 1000;
    const attemptCount = windowExpired ? 1 : record.attempt_count + 1;
    const shouldBlock = attemptCount > input.maximumAttempts;
    const nextBlockedUntil = shouldBlock ? new Date(now + input.blockSeconds * 1000) : null;
    await client.query(
      `UPDATE auth_rate_limits
       SET attempt_count = $1,
           window_started_at = CASE WHEN $2 THEN now() ELSE window_started_at END,
           blocked_until = $3,
           updated_at = now()
       WHERE action = $4 AND key_hash = $5`,
      [attemptCount, windowExpired, nextBlockedUntil, input.action, keyHash],
    );
    await client.query("COMMIT");
    if (shouldBlock) throw new RateLimitError(input.blockSeconds);
  } catch (error) {
    if (!(error instanceof RateLimitError)) {
      await client.query("ROLLBACK").catch(() => undefined);
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function clearAuthRateLimit(action: string, identifier?: string) {
  const keyHash = await requestKey(identifier);
  await getPool().query("DELETE FROM auth_rate_limits WHERE action = $1 AND key_hash = $2", [action, keyHash]);
}

export function rateLimitMessage(error: RateLimitError) {
  const minutes = Math.max(1, Math.ceil(error.retryAfterSeconds / 60));
  return `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
