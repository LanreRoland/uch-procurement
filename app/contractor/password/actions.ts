"use server";

import { createHash, randomBytes } from "crypto";
import { redirect } from "next/navigation";
import { getPool, query } from "@/lib/cms/db";
import { createPasswordCredential } from "@/lib/contractors/auth";
import { validateAccountEmail, validatePassword } from "@/lib/contractors/validation";
import { sendPasswordResetEmail } from "@/lib/email/brevo";
import { enforceAuthRateLimit } from "@/lib/security/rate-limit";
import { assertContractorPortal } from "@/lib/portal";

type State = { error?: string; success?: string } | null;

export async function requestPasswordResetAction(_state: State, formData: FormData): Promise<State> {
  try {
    assertContractorPortal();
    const email = validateAccountEmail(String(formData.get("email") || ""));
    await enforceAuthRateLimit({ action: "contractor-password-reset", identifier: email, maximumAttempts: 4, windowSeconds: 60 * 60, blockSeconds: 60 * 60 });
    const result = await query<{ id: string; email: string }>("SELECT id, email FROM contractor_accounts WHERE lower(email) = lower($1) LIMIT 1", [email]);
    const account = result.rows[0];
    if (account) {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      await query("UPDATE contractor_password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL", [account.id]);
      await query("INSERT INTO contractor_password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '30 minutes')", [account.id, tokenHash]);
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://uch-procurement.vercel.app";
      await sendPasswordResetEmail({ to: account.email, resetUrl: `${siteUrl}/contractor/password/reset?token=${encodeURIComponent(token)}` });
    }
    return { success: "If an account matches that email, a reset link has been sent." };
  } catch (error) {
    console.error("Password reset request failed", error);
    return { success: "If an account matches that email, a reset link has been sent." };
  }
}

export async function resetPasswordAction(_state: State, formData: FormData): Promise<State> {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  const confirmation = String(formData.get("confirm_password") || "");
  try {
    assertContractorPortal();
    validatePassword(password);
    if (password !== confirmation) throw new Error("Passwords do not match.");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const reset = await client.query<{ id: string; user_id: string }>("SELECT id, user_id FROM contractor_password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() FOR UPDATE", [tokenHash]);
      const record = reset.rows[0];
      if (!record) throw new Error("This reset link is invalid or has expired.");
      const credential = await createPasswordCredential(password);
      await client.query("UPDATE contractor_accounts SET password_salt = $1, password_hash = $2, session_version = session_version + 1 WHERE id = $3", [credential.salt, credential.passwordHash, record.user_id]);
      await client.query("UPDATE contractor_password_resets SET used_at = now() WHERE id = $1", [record.id]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to reset the password." };
  }
  redirect("/contractor/login?reset=success");
}
