"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/lib/cms/db";
import { requireAdmin } from "@/lib/cms/auth";
import { sendBidReviewEmail, sendDocumentsDecisionEmail } from "@/lib/email/brevo";

function decisionReason(formData: FormData, name: string) {
  const reason = String(formData.get(name) || "").trim();
  if (reason.length < 10) throw new Error("Provide a clear reason of at least 10 characters.");
  if (reason.length > 2000) throw new Error("The reason must be 2,000 characters or less.");
  return reason;
}

async function notification(client: import("pg").PoolClient, bidId: string) {
  const result = await client.query<{ contact_email: string; title: string }>(
    `SELECT p.contact_email, t.title FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`,
    [bidId],
  );
  return result.rows[0] || null;
}

export async function approveDocumentsAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  if (formData.get("confirm_documents_approval") !== "approved") throw new Error("Confirm approval of the complete supporting-document package.");
  const client = await getPool().connect();
  let notify: { contact_email: string; title: string } | null = null;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (bid.rows[0]?.status !== "documents_submitted") throw new Error("Only submitted supporting documents can be approved.");
    const missing = await client.query(`SELECT r.id FROM tender_requirements r JOIN bids b ON b.tender_id = r.tender_id LEFT JOIN bid_documents d ON d.bid_id = b.id AND d.requirement_id = r.id WHERE b.id = $1 AND r.required AND d.id IS NULL LIMIT 1`, [bidId]);
    if (missing.rowCount) throw new Error("Every required supporting document must be uploaded before approval.");
    await client.query("UPDATE bids SET status = 'documents_approved', documents_reviewed_at = now(), documents_decision_reason = NULL WHERE id = $1", [bidId]);
    notify = await notification(client, bidId);
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'supporting_documents_approved', 'bid', $2, 'Complete supporting-document package approved.')`, [admin.username, bidId]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendDocumentsDecisionEmail({ to: notify.contact_email, tenderTitle: notify.title, approved: true, bidId });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?documents_approved=1`);
}

export async function declineDocumentsAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  const reason = decisionReason(formData, "documents_decline_reason");
  if (formData.get("confirm_documents_decline") !== "declined") throw new Error("Confirm the supporting-document decline decision.");
  const client = await getPool().connect();
  let notify: { contact_email: string; title: string } | null = null;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (bid.rows[0]?.status !== "documents_submitted") throw new Error("Only submitted supporting documents can be declined.");
    await client.query("UPDATE bids SET status = 'documents_declined', documents_reviewed_at = now(), documents_decision_reason = $1 WHERE id = $2", [reason, bidId]);
    notify = await notification(client, bidId);
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'supporting_documents_declined', 'bid', $2, $3)`, [admin.username, bidId, reason]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendDocumentsDecisionEmail({ to: notify.contact_email, tenderTitle: notify.title, approved: false, bidId, reason });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?documents_declined=1`);
}

export async function acceptFinalBidAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  if (formData.get("confirm_final_acceptance") !== "accepted") throw new Error("Confirm final acceptance before accepting the bid.");
  const client = await getPool().connect();
  let notify: { contact_email: string; title: string } | null = null;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (bid.rows[0]?.status !== "bid_submitted") throw new Error("Only a submitted final bid can be accepted.");
    await client.query("UPDATE bids SET status = 'bid_accepted', decision_reason = NULL, reviewed_at = now() WHERE id = $1", [bidId]);
    notify = await notification(client, bidId);
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'final_bid_accepted', 'bid', $2, 'Final technical and financial bid accepted.')`, [admin.username, bidId]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendBidReviewEmail({ to: notify.contact_email, tenderTitle: notify.title, status: "accepted", bidId });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?bid_accepted=1`);
}

export async function declineFinalBidAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  const reason = decisionReason(formData, "bid_decline_reason");
  if (formData.get("confirm_final_decline") !== "declined") throw new Error("Confirm the final decline decision.");
  const client = await getPool().connect();
  let notify: { contact_email: string; title: string } | null = null;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (bid.rows[0]?.status !== "bid_submitted") throw new Error("Only a submitted final bid can be declined.");
    await client.query("UPDATE bids SET status = 'bid_declined', decision_reason = $1, reviewed_at = now() WHERE id = $2", [reason, bidId]);
    notify = await notification(client, bidId);
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'final_bid_declined', 'bid', $2, $3)`, [admin.username, bidId, reason]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendBidReviewEmail({ to: notify.contact_email, tenderTitle: notify.title, status: "declined", bidId, reason });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?bid_declined=1`);
}
