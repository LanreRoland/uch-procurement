import type { ContractorDocument, ContractorProfile, ContractorStatus } from "@/lib/contractors/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendRegistrationDecisionEmail } from "@/lib/email/resend";

export interface ContractorRegistrationSummary extends ContractorProfile {
  document_count: number;
}

export async function listContractorRegistrations(): Promise<ContractorRegistrationSummary[]> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("contractor_profiles")
    .select("*, contractor_documents(count)")
    .order("updated_at", { ascending: false });
  if (error) throw new Error("Unable to load contractor registrations.");

  return (data ?? [])
    .map((row) => ({
      ...row,
      document_count: row.contractor_documents?.[0]?.count ?? 0,
      contractor_documents: undefined,
    })) as ContractorRegistrationSummary[];
}

export async function getContractorRegistration(userId: string) {
  const supabase = createSupabaseAdminClient();
  const [profileResult, documentResult] = await Promise.all([
    supabase.from("contractor_profiles").select("*").eq("user_id", userId).maybeSingle<ContractorProfile>(),
    supabase.from("contractor_documents").select("*").eq("user_id", userId).eq("document_type", "cac_certificate").maybeSingle<ContractorDocument>(),
  ]);
  if (profileResult.error || documentResult.error) throw new Error("Unable to load this contractor registration.");
  return {
    profile: profileResult.data ?? null,
    document: documentResult.data ?? null,
  };
}

export async function reviewContractorRegistration(input: {
  userId: string;
  decision: Extract<ContractorStatus, "approved" | "correction_required" | "declined">;
  reason: string;
  reviewer: string;
}) {
  const reason = input.reason.trim();
  if (input.decision !== "approved" && (reason.length < 10 || reason.length > 1000)) {
    throw new Error("Give a clear reason between 10 and 1,000 characters.");
  }
  if (input.decision === "approved" && reason.length > 1000) {
    throw new Error("Review note must be 1,000 characters or less.");
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.rpc("review_contractor_registration", {
    target_user_id: input.userId,
    review_decision: input.decision,
    review_reason_text: reason || null,
    reviewer_identifier: input.reviewer,
  });
  if (error) {
    if (error.message.includes("no longer awaiting review")) {
      throw new Error("This registration is no longer awaiting review.");
    }
    throw new Error("Unable to record the verification decision.");
  }

  const { data: profile } = await supabase
    .from("contractor_profiles")
    .select("company_name,contact_email")
    .eq("user_id", input.userId)
    .maybeSingle();
  if (profile) {
    await sendRegistrationDecisionEmail({
      to: profile.contact_email,
      companyName: profile.company_name,
      decision: input.decision,
      reason: reason || null,
    });
  }
}
