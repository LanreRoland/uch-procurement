"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { getPool } from "@/lib/cms/db";
import {
  clearContractorSession,
  createContractorAccount,
  createContractorSession,
  requireContractor,
  verifyContractorCredentials,
} from "@/lib/contractors/auth";
import type { ContractorActionState } from "@/lib/contractors/types";
import { validateAccountEmail, validatePassword, validateRegistrationForm } from "@/lib/contractors/validation";
import { sendProcurementReviewAlert, sendRegistrationSubmittedEmail } from "@/lib/email/resend";

const maxFileSize = 5 * 1024 * 1024;

function detectAllowedFile(bytes: Uint8Array) {
  const pdf = bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, i) => bytes[i] === value);
  if (pdf) return { mime: "application/pdf", suffix: "pdf" };
  if (jpeg) return { mime: "image/jpeg", suffix: "jpg" };
  if (png) return { mime: "image/png", suffix: "png" };
  throw new Error("CAC document must be a genuine PDF, JPEG, or PNG file.");
}

function safeOriginalName(name: string) {
  return name.replace(/[^A-Za-z0-9._ -]/g, "_").slice(0, 180) || "cac-document";
}

export async function signUpContractorAction(
  _state: ContractorActionState | null,
  formData: FormData,
): Promise<ContractorActionState> {
  try {
    const email = validateAccountEmail(String(formData.get("email") || ""));
    const password = String(formData.get("password") || "");
    const confirmation = String(formData.get("confirm_password") || "");
    validatePassword(password);
    if (password !== confirmation) throw new Error("Passwords do not match.");
    const account = await createContractorAccount(email, password);
    await createContractorSession(account);
  } catch (error) {
    unstable_rethrow(error);
    const message = error instanceof Error ? error.message : "Unable to create the account.";
    if (message.includes("already exists")) return { error: message };
    console.error("Contractor account creation failed", { error: error instanceof Error ? error.name : "UnknownError" });
    return { error: "Unable to create the account right now. Please try again shortly." };
  }
  redirect("/contractor/dashboard");
}

export async function loginContractorAction(
  _state: ContractorActionState | null,
  formData: FormData,
): Promise<ContractorActionState> {
  try {
    const email = validateAccountEmail(String(formData.get("email") || ""));
    const password = String(formData.get("password") || "");
    const account = await verifyContractorCredentials(email, password);
    if (!account) return { error: "Invalid email or password." };
    await createContractorSession(account);
  } catch (error) {
    console.error("Contractor login failed", { error: error instanceof Error ? error.name : "UnknownError" });
    return { error: "Unable to sign in right now. Please try again shortly." };
  }
  redirect("/contractor/dashboard");
}

export async function logoutContractorAction() {
  await clearContractorSession();
  redirect("/");
}

export async function saveRegistrationAction(
  _state: ContractorActionState | null,
  formData: FormData,
): Promise<ContractorActionState> {
  try {
    const account = await requireContractor();
    const registration = validateRegistrationForm(formData);
    const fileValue = formData.get("cac_document");
    let file: { bytes: Buffer; mime: string; suffix: string; originalName: string; size: number; sha256: string } | null = null;

    if (fileValue instanceof File && fileValue.size > 0) {
      if (fileValue.size > maxFileSize) throw new Error("CAC document must be 5 MB or smaller.");
      const bytes = new Uint8Array(await fileValue.arrayBuffer());
      const detected = detectAllowedFile(bytes);
      const declaredMime = fileValue.type.toLowerCase();
      if (declaredMime && declaredMime !== detected.mime) throw new Error("The document content does not match its declared file type.");
      file = {
        bytes: Buffer.from(bytes),
        mime: detected.mime,
        suffix: detected.suffix,
        originalName: safeOriginalName(fileValue.name),
        size: fileValue.size,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      };
    }

    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const current = await client.query<{ status: string }>("SELECT status FROM contractor_profiles WHERE user_id = $1 FOR UPDATE", [account.id]);
      if (current.rows[0] && !["draft", "correction_required"].includes(current.rows[0].status)) {
        throw new Error("This registration is locked while it is under review.");
      }
      await client.query(
        `INSERT INTO contractor_profiles
          (user_id, company_name, cac_number, contact_name, contact_email, contact_phone, registered_address)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id) DO UPDATE SET
           company_name = EXCLUDED.company_name,
           cac_number = EXCLUDED.cac_number,
           contact_name = EXCLUDED.contact_name,
           contact_email = EXCLUDED.contact_email,
           contact_phone = EXCLUDED.contact_phone,
           registered_address = EXCLUDED.registered_address`,
        [account.id, registration.company_name, registration.cac_number, registration.contact_name, registration.contact_email, registration.contact_phone, registration.registered_address],
      );
      if (file) {
        const storagePath = `${account.id}/cac/cac-certificate.${file.suffix}`;
        await client.query(
          `INSERT INTO contractor_documents
            (user_id, document_type, storage_path, original_name, mime_type, size_bytes, sha256, content)
           VALUES ($1, 'cac_certificate', $2, $3, $4, $5, $6, $7)
           ON CONFLICT (user_id, document_type) DO UPDATE SET
             storage_path = EXCLUDED.storage_path,
             original_name = EXCLUDED.original_name,
             mime_type = EXCLUDED.mime_type,
             size_bytes = EXCLUDED.size_bytes,
             sha256 = EXCLUDED.sha256,
             content = EXCLUDED.content,
             uploaded_at = now()`,
          [account.id, storagePath, file.originalName, file.mime, file.size, file.sha256, file.bytes],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505") throw new Error("That CAC number is already registered.");
      throw error;
    } finally {
      client.release();
    }
    revalidatePath("/contractor/dashboard");
    return { success: "Registration draft saved securely." };
  } catch (error) {
    unstable_rethrow(error);
    return { error: error instanceof Error ? error.message : "Unable to save the registration." };
  }
}

export async function submitRegistrationAction(
  _state: ContractorActionState | null,
): Promise<ContractorActionState> {
  try {
    const account = await requireContractor();
    const client = await getPool().connect();
    let profile: { user_id: string; company_name: string; cac_number: string; contact_email: string };
    try {
      await client.query("BEGIN");
      const profileResult = await client.query<{
        user_id: string; company_name: string; cac_number: string; contact_email: string; status: string;
      }>("SELECT user_id, company_name, cac_number, contact_email, status FROM contractor_profiles WHERE user_id = $1 FOR UPDATE", [account.id]);
      const current = profileResult.rows[0];
      const documentResult = await client.query("SELECT 1 FROM contractor_documents WHERE user_id = $1 AND document_type = 'cac_certificate'", [account.id]);
      if (!current || documentResult.rowCount !== 1) throw new Error("Complete the profile and upload the CAC document before submitting.");
      if (!["draft", "correction_required"].includes(current.status)) throw new Error("This registration has already been submitted.");
      await client.query(
        `UPDATE contractor_profiles
         SET status = 'pending_review', submitted_at = now(), review_reason = NULL, reviewed_at = NULL, reviewed_by = NULL
         WHERE user_id = $1`,
        [account.id],
      );
      await client.query(
        `INSERT INTO contractor_audit_events (user_id, event_type, actor_type, detail)
         VALUES ($1, 'registration_submitted', 'contractor', NULL)`,
        [account.id],
      );
      await client.query("COMMIT");
      profile = current;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    const notifications: Promise<boolean>[] = [
      sendRegistrationSubmittedEmail({ to: profile.contact_email, companyName: profile.company_name }),
    ];
    const procurementEmail = process.env.PROCUREMENT_NOTIFICATION_EMAIL;
    if (procurementEmail) notifications.push(sendProcurementReviewAlert({ to: procurementEmail, companyName: profile.company_name, cacNumber: profile.cac_number, userId: profile.user_id }));
    await Promise.all(notifications);
    revalidatePath("/contractor/dashboard");
    return { success: "Registration submitted for procurement review." };
  } catch (error) {
    unstable_rethrow(error);
    return { error: error instanceof Error ? error.message : "Unable to submit the registration." };
  }
}
