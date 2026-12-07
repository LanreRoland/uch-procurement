"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ContractorActionState } from "@/lib/contractors/types";
import { validateAccountEmail, validatePassword, validateRegistrationForm } from "@/lib/contractors/validation";
import { sendProcurementReviewAlert, sendRegistrationSubmittedEmail } from "@/lib/email/resend";

const documentBucket = "contractor-documents";
const maxFileSize = 5 * 1024 * 1024;

async function requireContractor() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/contractor/login");
  return { supabase, user };
}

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

    const supabase = await createSupabaseServerClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: siteUrl ? { emailRedirectTo: `${siteUrl}/auth/callback?next=/contractor/dashboard` } : undefined,
    });
    if (error) throw new Error("Unable to create the account. Check your details and try again.");

    if (data.session) redirect("/contractor/dashboard");
    return { success: "Check your email and use the secure confirmation link to activate your account." };
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
    return { error: error instanceof Error ? error.message : "Unable to create the account." };
  }
}

export async function loginContractorAction(
  _state: ContractorActionState | null,
  formData: FormData,
): Promise<ContractorActionState> {
  try {
    const email = validateAccountEmail(String(formData.get("email") || ""));
    const password = String(formData.get("password") || "");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: "Invalid email or password, or the account has not been confirmed." };
  } catch {
    return { error: "Invalid email or password, or the account has not been confirmed." };
  }
  redirect("/contractor/dashboard");
}

export async function logoutContractorAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function saveRegistrationAction(
  _state: ContractorActionState | null,
  formData: FormData,
): Promise<ContractorActionState> {
  try {
    const { supabase, user } = await requireContractor();
    const registration = validateRegistrationForm(formData);

    const { data: current } = await supabase
      .from("contractor_profiles")
      .select("status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (current && !["draft", "correction_required"].includes(current.status)) {
      throw new Error("This registration is locked while it is under review.");
    }

    const { error: profileError } = await supabase.from("contractor_profiles").upsert(
      { user_id: user.id, ...registration },
      { onConflict: "user_id" },
    );
    if (profileError) {
      if (profileError.code === "23505") throw new Error("That CAC number is already registered.");
      throw new Error("Unable to save the company profile.");
    }

    const fileValue = formData.get("cac_document");
    if (fileValue instanceof File && fileValue.size > 0) {
      if (fileValue.size > maxFileSize) throw new Error("CAC document must be 5 MB or smaller.");
      const bytes = new Uint8Array(await fileValue.arrayBuffer());
      const detected = detectAllowedFile(bytes);
      const declaredMime = fileValue.type.toLowerCase();
      if (declaredMime && declaredMime !== detected.mime) {
        throw new Error("The document content does not match its declared file type.");
      }

      const path = `${user.id}/cac/cac-certificate.${detected.suffix}`;
      const { data: oldDocument } = await supabase
        .from("contractor_documents")
        .select("storage_path")
        .eq("user_id", user.id)
        .eq("document_type", "cac_certificate")
        .maybeSingle();

      const { error: uploadError } = await supabase.storage
        .from(documentBucket)
        .upload(path, bytes, { contentType: detected.mime, upsert: true, cacheControl: "0" });
      if (uploadError) throw new Error("Unable to upload the CAC document securely.");

      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const { error: metadataError } = await supabase.from("contractor_documents").upsert(
        {
          user_id: user.id,
          document_type: "cac_certificate",
          storage_path: path,
          original_name: safeOriginalName(fileValue.name),
          mime_type: detected.mime,
          size_bytes: fileValue.size,
          sha256,
          uploaded_at: new Date().toISOString(),
        },
        { onConflict: "user_id,document_type" },
      );
      if (metadataError) {
        if (!oldDocument?.storage_path || oldDocument.storage_path !== path) {
          await supabase.storage.from(documentBucket).remove([path]);
        }
        throw new Error("Document upload could not be recorded. Please upload it again.");
      }
      if (oldDocument?.storage_path && oldDocument.storage_path !== path) {
        await supabase.storage.from(documentBucket).remove([oldDocument.storage_path]);
      }
    }

    revalidatePath("/contractor/dashboard");
    return { success: "Registration draft saved securely." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to save the registration." };
  }
}

export async function submitRegistrationAction(
  _state: ContractorActionState | null,
): Promise<ContractorActionState> {
  try {
    const { supabase, user } = await requireContractor();
    const { error } = await supabase.rpc("submit_contractor_registration");
    if (error) throw new Error("Complete the profile and upload the CAC document before submitting.");
    const { data: profile } = await supabase
      .from("contractor_profiles")
      .select("user_id,company_name,cac_number,contact_email")
      .eq("user_id", user.id)
      .single();
    if (profile) {
      const notifications: Promise<boolean>[] = [
        sendRegistrationSubmittedEmail({
          to: profile.contact_email,
          companyName: profile.company_name,
        }),
      ];
      const procurementEmail = process.env.PROCUREMENT_NOTIFICATION_EMAIL;
      if (procurementEmail) {
        notifications.push(sendProcurementReviewAlert({
          to: procurementEmail,
          companyName: profile.company_name,
          cacNumber: profile.cac_number,
          userId: profile.user_id,
        }));
      }
      await Promise.all(notifications);
    }
    revalidatePath("/contractor/dashboard");
    return { success: "Registration submitted for procurement review." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to submit the registration." };
  }
}
