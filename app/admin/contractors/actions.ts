"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/cms/auth";
import { reviewContractorRegistration } from "@/lib/contractors/admin";
import type { ContractorActionState } from "@/lib/contractors/types";

export async function reviewContractorAction(
  _state: ContractorActionState | null,
  formData: FormData,
): Promise<ContractorActionState> {
  const admin = await requireAdmin();
  const userId = String(formData.get("user_id") || "");
  const decision = String(formData.get("decision") || "");
  const reason = String(formData.get("reason") || "");

  if (!/^[0-9a-f-]{36}$/i.test(userId)) return { error: "Invalid contractor identifier." };
  if (!["approved", "correction_required", "declined"].includes(decision)) return { error: "Choose a valid review decision." };

  try {
    await reviewContractorRegistration({
      userId,
      decision: decision as "approved" | "correction_required" | "declined",
      reason,
      reviewer: admin.username,
    });
    revalidatePath("/admin");
    revalidatePath("/admin/contractors");
    revalidatePath(`/admin/contractors/${userId}`);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to record this review." };
  }
  redirect("/admin/contractors");
}
