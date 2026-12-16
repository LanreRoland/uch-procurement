"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/lib/cms/db";
import { requireAdmin } from "@/lib/cms/auth";
import { sendBidReviewEmail } from "@/lib/email/resend";

export async function reviewBidDocumentAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  const documentId = String(formData.get("document_id") || "");
  const decision = String(formData.get("decision") || "");
  const reason = String(formData.get("reason") || "").trim();
  if (!["approved", "declined", "clarification_required"].includes(decision)) throw new Error("Select a valid review decision.");
  if (decision !== "approved" && reason.length < 10) throw new Error("A clear reason of at least 10 characters is required.");
  const client = await getPool().connect();
  let notification: { email: string; tender: string; status: string } | null = null;
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE bid_documents SET review_status = $1, review_reason = $2, reviewed_at = now(), reviewed_by = $3
       WHERE id = $4 AND bid_id = $5`, [decision, reason || null, admin.username, documentId, bidId],
    );
    const counts = await client.query<{ declined: string; clarification: string; pending: string }>(
      `SELECT count(*) FILTER (WHERE review_status = 'declined')::text AS declined,
              count(*) FILTER (WHERE review_status = 'clarification_required')::text AS clarification,
              count(*) FILTER (WHERE review_status = 'pending')::text AS pending
       FROM bid_documents WHERE bid_id = $1`, [bidId],
    );
    const item = counts.rows[0];
    const status = Number(item.declined) > 0 ? "declined" : Number(item.clarification) > 0 ? "clarification_required" : Number(item.pending) > 0 ? "under_review" : "accepted";
    await client.query("UPDATE bids SET status = $1, reviewed_at = CASE WHEN $1 IN ('accepted','declined') THEN now() ELSE reviewed_at END WHERE id = $2", [status, bidId]);
    const notificationResult = await client.query<{ contact_email: string; title: string }>(`SELECT p.contact_email, t.title FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`, [bidId]);
    notification = { email: notificationResult.rows[0].contact_email, tender: notificationResult.rows[0].title, status };
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('administrator', $1, 'bid_document_reviewed', 'bid', $2, $3)`, [admin.username, bidId, `${decision}: ${reason}`],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  if (notification) await sendBidReviewEmail({ to: notification.email, tenderTitle: notification.tender, status: notification.status, bidId });
  revalidatePath(`/admin/bids/${bidId}`);
  revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}`);
}
