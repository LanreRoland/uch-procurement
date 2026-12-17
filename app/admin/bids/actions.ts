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
    const bidResult = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (!bidResult.rows[0]) throw new Error("This bid was not found.");
    if (bidResult.rows[0].status === "accepted") throw new Error("A finally accepted bid can no longer be changed through individual document review.");
    const updated = await client.query(
      `UPDATE bid_documents SET review_status = $1, review_reason = $2, reviewed_at = now(), reviewed_by = $3
       WHERE id = $4 AND bid_id = $5`, [decision, reason || null, admin.username, documentId, bidId],
    );
    if (updated.rowCount !== 1) throw new Error("That bid document was not found.");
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

export async function acceptCompleteBidAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  if (formData.get("confirm_final_acceptance") !== "accepted") {
    throw new Error("Confirm final acceptance before accepting the bid.");
  }

  const client = await getPool().connect();
  let notification: { email: string; tender: string } | null = null;
  try {
    await client.query("BEGIN");
    const bidResult = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    const bid = bidResult.rows[0];
    if (!bid || !["submitted", "under_review", "clarification_required", "declined"].includes(bid.status)) {
      throw new Error("Only a submitted bid awaiting a decision can receive final acceptance.");
    }

    const missing = await client.query(
      `SELECT r.id
       FROM tender_requirements r
       JOIN bids b ON b.tender_id = r.tender_id
       LEFT JOIN bid_documents d ON d.bid_id = b.id AND d.requirement_id = r.id
       WHERE b.id = $1 AND r.required AND d.id IS NULL
       LIMIT 1`,
      [bidId],
    );
    if (missing.rowCount) throw new Error("Every required document must be uploaded before final acceptance.");

    await client.query(
      `UPDATE bid_documents
       SET review_status = 'approved', review_reason = NULL, reviewed_at = now(), reviewed_by = $1
       WHERE bid_id = $2`,
      [admin.username, bidId],
    );
    await client.query("UPDATE bids SET status = 'accepted', reviewed_at = now() WHERE id = $1", [bidId]);
    const notificationResult = await client.query<{ contact_email: string; title: string }>(
      `SELECT p.contact_email, t.title
       FROM bids b
       JOIN contractor_profiles p ON p.user_id = b.contractor_id
       JOIN tenders t ON t.id = b.tender_id
       WHERE b.id = $1`,
      [bidId],
    );
    const item = notificationResult.rows[0];
    if (item) notification = { email: item.contact_email, tender: item.title };
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('administrator', $1, 'bid_finally_accepted', 'bid', $2, 'Final acceptance superseded individual document approvals.')`,
      [admin.username, bidId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  if (notification) {
    await sendBidReviewEmail({ to: notification.email, tenderTitle: notification.tender, status: "accepted", bidId });
  }
  revalidatePath(`/admin/bids/${bidId}`);
  revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?accepted=1`);
}
