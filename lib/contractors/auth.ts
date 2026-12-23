import { createHmac, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "@/lib/cms/db";
import { assertContractorPortal, isAdminPortal } from "@/lib/portal";
import { safeContractorReturnPath } from "@/lib/contractors/redirect";

const cookieName = "uch_contractor_session";
const maxAge = 60 * 60 * 12;

export interface ContractorAccount {
  id: string;
  email: string;
  session_version: number;
}

interface StoredAccount extends ContractorAccount {
  password_salt: string;
  password_hash: string;
}

function getSessionSecret() {
  const secret = process.env.CONTRACTOR_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error("Contractor sessions are not configured.");
  return `contractor:${secret}`;
}

function sign(value: string) {
  return createHmac("sha256", getSessionSecret()).update(value).digest("hex");
}

function safeEqual(leftValue: string, rightValue: string) {
  const left = Buffer.from(leftValue);
  const right = Buffer.from(rightValue);
  return left.length === right.length && timingSafeEqual(left, right);
}

function deriveKey(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function createContractorAccount(email: string, password: string) {
  assertContractorPortal();
  const salt = randomBytes(24).toString("base64");
  const passwordHash = (await deriveKey(password, salt)).toString("base64");
  try {
    const { rows } = await query<ContractorAccount>(
      `INSERT INTO contractor_accounts (email, password_salt, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, session_version`,
      [email, salt, passwordHash],
    );
    return rows[0];
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("An account already exists for this email address.");
    }
    throw error;
  }
}

export async function verifyContractorCredentials(email: string, password: string) {
  assertContractorPortal();
  const { rows } = await query<StoredAccount>(
    `SELECT id, email, password_salt, password_hash, session_version
     FROM contractor_accounts
     WHERE lower(email) = lower($1)
     LIMIT 1`,
    [email],
  );
  const account = rows[0];
  if (!account) return null;
  const candidate = (await deriveKey(password, account.password_salt)).toString("base64");
  if (!safeEqual(candidate, account.password_hash)) return null;
  await query("UPDATE contractor_accounts SET last_login_at = now() WHERE id = $1", [account.id]);
  return { id: account.id, email: account.email, session_version: account.session_version };
}

export async function createPasswordCredential(password: string) {
  assertContractorPortal();
  const salt = randomBytes(24).toString("base64");
  const passwordHash = (await deriveKey(password, salt)).toString("base64");
  return { salt, passwordHash };
}

export async function updateContractorPassword(userId: string, password: string) {
  const { salt, passwordHash } = await createPasswordCredential(password);
  await query("UPDATE contractor_accounts SET password_salt = $1, password_hash = $2, session_version = session_version + 1 WHERE id = $3", [salt, passwordHash, userId]);
}

export async function createContractorSession(account: ContractorAccount) {
  assertContractorPortal();
  const issuedAt = Date.now().toString();
  const payload = `${account.id}:${account.session_version}:${issuedAt}`;
  const cookieStore = await cookies();
  cookieStore.set(cookieName, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge,
    path: "/",
  });
}

export async function clearContractorSession() {
  const cookieStore = await cookies();
  cookieStore.delete(cookieName);
}

export async function getContractorSession(): Promise<ContractorAccount | null> {
  if (isAdminPortal()) return null;
  const cookieStore = await cookies();
  const value = cookieStore.get(cookieName)?.value;
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature || !safeEqual(sign(payload), signature)) return null;
  const [id, sessionVersion, issuedAt] = payload.split(":");
  const age = Date.now() - Number(issuedAt);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^\d+$/.test(sessionVersion) || !Number.isFinite(age) || age < 0 || age > maxAge * 1000) return null;
  const { rows } = await query<ContractorAccount>(
    "SELECT id, email, session_version FROM contractor_accounts WHERE id = $1 AND session_version = $2 LIMIT 1",
    [id, Number(sessionVersion)],
  );
  return rows[0] ?? null;
}

export async function requireContractor(returnTo?: string) {
  const account = await getContractorSession();
  if (!account) {
    const safeReturnTo = safeContractorReturnPath(returnTo);
    redirect(safeReturnTo ? `/contractor/login?returnTo=${encodeURIComponent(safeReturnTo)}` : "/contractor/login");
  }
  return account;
}

export async function requireApprovedContractor(returnTo?: string) {
  const account = await requireContractor(returnTo);
  const { rows } = await query<{ status: string }>(
    "SELECT status FROM contractor_profiles WHERE user_id = $1 LIMIT 1",
    [account.id],
  );
  if (rows[0]?.status !== "approved") redirect("/contractor/dashboard?notice=verification-required");
  return account;
}
