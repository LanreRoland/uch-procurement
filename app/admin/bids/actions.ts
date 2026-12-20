"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/lib/cms/db";
import { requireAdmin } from "@/lib/cms/auth";
import { sendBidReviewEmail } from "@/lib/email/brevo";

const reviewableStatuses = ["submitted", "under_review", "clarification_required"];

export async function acceptCompleteBidAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  if (formData.get("confirm_final_acceptance") !== "accepted") throw new Error("Confirm final acceptance before accepting the bid.");

  const client = await getPool().connect();
  let notification: { email: string; tender: string } | null = null;
  try {
    await client.query("BEGIN");
    const bidResult = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    const bid = bidResult.rows[0];
    if (!bid || !reviewableStatuses.includes(bid.status)) throw new Error("Only a submitted bid awaiting a final decision can be accepted.");

    const missing = await client.query(
      `SELECT r.id FROM tender_requirements r
       JOIN bids b ON b.tender_id = r.tender_id
       LEFT JOIN bid_documents d ON d.bid_id = b.id AND d.requirement_id = r.id
       WHERE b.id = $1 AND r.required AND d.id IS NULL LIMIT 1`,
      [bidId],
    );
    if (missing.rowCount) throw new Error("Every required document must be uploaded before final acceptance.");

    await client.query("UPDATE bids SET status = 'accepted', decision_reason = NULL, reviewed_at = now() WHERE id = $1", [bidId]);
    const notificationResult = await client.query<{ contact_email: string; title: string }>(
      `SELECT p.contact_email, t.title FROM bids b
       JOIN contractor_profiles p ON p.user_id = b.contractor_id
       JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`,
      [bidId],
    );
    const item = notificationResult.rows[0];
    if (item) notification = { email: item.contact_email, tender: item.title };
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('administrator', $1, 'bid_finally_accepted', 'bid', $2, 'Complete bid accepted after document preview.')`,
      [admin.username, bidId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  if (notification) await sendBidReviewEmail({ to: notification.email, tenderTitle: notification.tender, status: "accepted", bidId });
  revalidatePath(`/admin/bids/${bidId}`);
  revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?accepted=1`);
}

export async function declineCompleteBidAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  const reason = String(formData.get("decline_reason") || "").trim();
  if (formData.get("confirm_final_decline") !== "declined") throw new Error("Confirm the final decline decision.");
  if (reason.length < 10) throw new Error("Provide a clear decline reason of at least 10 characters.");
  if (reason.length > 2000) throw new Error("The decline reason must be 2,000 characters or less.");

  const client = await getPool().connect();
  let notification: { email: string; tender: string } | null = null;
  try {
    await client.query("BEGIN");
    const bidResult = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    const bid = bidResult.rows[0];
    if (!bid || !reviewableStatuses.includes(bid.status)) throw new Error("Only a submitted bid awaiting a final decision can be declined.");

    await client.query("UPDATE bids SET status = 'declined', decision_reason = $1, reviewed_at = now() WHERE id = $2", [reason, bidId]);
    const notificationResult = await client.query<{ contact_email: string; title: string }>(
      `SELECT p.contact_email, t.title FROM bids b
       JOIN contractor_profiles p ON p.user_id = b.contractor_id
       JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`,
      [bidId],
    );
    const item = notificationResult.rows[0];
    if (item) notification = { email: item.contact_email, tender: item.title };
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('administrator', $1, 'bid_finally_declined', 'bid', $2, $3)`,
      [admin.username, bidId, reason],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  if (notification) await sendBidReviewEmail({ to: notification.email, tenderTitle: notification.tender, status: "declined", bidId, reason });
  revalidatePath(`/admin/bids/${bidId}`);
  revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?declined=1`);
}
