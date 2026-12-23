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
  let resubmissionAllowed = false;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string; document_decline_count: number }>("SELECT status, document_decline_count FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (bid.rows[0]?.status !== "documents_submitted") throw new Error("Only submitted supporting documents can be declined.");
    resubmissionAllowed = bid.rows[0].document_decline_count === 0;
    const nextStatus = resubmissionAllowed ? "documents_declined" : "documents_barred";
    await client.query(
      "UPDATE bids SET status = $1, document_decline_count = LEAST(document_decline_count + 1, 2), documents_reviewed_at = now(), documents_decision_reason = $2 WHERE id = $3",
      [nextStatus, reason, bidId],
    );
    notify = await notification(client, bidId);
    const auditDetail = `${resubmissionAllowed ? "First decline: one final document resubmission permitted." : "Second decline: contractor barred from reapplying to this tender."}\n\n${reason}`;
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'supporting_documents_declined', 'bid', $2, $3)`, [admin.username, bidId, auditDetail]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendDocumentsDecisionEmail({ to: notify.contact_email, tenderTitle: notify.title, approved: false, bidId, reason, resubmissionAllowed });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?${resubmissionAllowed ? "documents_declined" : "documents_barred"}=1`);
}

export async function approveTechnicalEvaluationAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  if (formData.get("confirm_technical_approval") !== "approved") throw new Error("Confirm the technical evaluation approval.");
  const client = await getPool().connect();
  let notify: { contact_email: string; title: string } | null = null;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (bid.rows[0]?.status !== "technical_submitted") throw new Error("Only a submitted technical proposal can be approved.");
    await client.query("UPDATE bids SET status = 'technical_approved', technical_decision_reason = NULL, technical_reviewed_at = now() WHERE id = $1", [bidId]);
    notify = await notification(client, bidId);
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'technical_evaluation_approved', 'bid', $2, 'Technical proposal approved; financial evaluation unlocked.')`, [admin.username, bidId]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendBidReviewEmail({ to: notify.contact_email, tenderTitle: notify.title, status: "technical_approved", bidId });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?technical_approved=1`);
}

export async function declineTechnicalEvaluationAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  const reason = decisionReason(formData, "technical_decline_reason");
  if (formData.get("confirm_technical_decline") !== "declined") throw new Error("Confirm the technical evaluation decline.");
  const client = await getPool().connect();
  let notify: { contact_email: string; title: string } | null = null;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (bid.rows[0]?.status !== "technical_submitted") throw new Error("Only a submitted technical proposal can be declined.");
    await client.query("UPDATE bids SET status = 'technical_declined', technical_decision_reason = $1, technical_reviewed_at = now() WHERE id = $2", [reason, bidId]);
    notify = await notification(client, bidId);
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'technical_evaluation_declined', 'bid', $2, $3)`, [admin.username, bidId, reason]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendBidReviewEmail({ to: notify.contact_email, tenderTitle: notify.title, status: "technical_declined", bidId, reason });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?technical_declined=1`);
}

export async function awardFinancialEvaluationAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  if (formData.get("confirm_financial_award") !== "awarded") throw new Error("Confirm the final financial award decision.");
  const client = await getPool().connect();
  let notify: { contact_email: string; title: string } | null = null;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string; tender_id: string }>("SELECT status, tender_id FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    const current = bid.rows[0];
    if (current?.status !== "financial_submitted") throw new Error("Only a submitted financial proposal can be awarded.");
    await client.query("SELECT id FROM tenders WHERE id = $1 FOR UPDATE", [current.tender_id]);
    const existingAward = await client.query("SELECT id FROM bids WHERE tender_id = $1 AND status = 'awarded' AND id <> $2 LIMIT 1 FOR UPDATE", [current.tender_id, bidId]);
    if (existingAward.rowCount) throw new Error("This opportunity already has an awarded contractor.");
    await client.query("UPDATE bids SET status = 'awarded', financial_decision_reason = NULL, financial_reviewed_at = now(), reviewed_at = now(), awarded_at = now() WHERE id = $1", [bidId]);
    await client.query("UPDATE tenders SET status = 'awarded', updated_at = now() WHERE id = $1", [current.tender_id]);
    notify = await notification(client, bidId);
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'contract_awarded', 'bid', $2, 'Financial evaluation approved; contractor awarded the opportunity.')`, [admin.username, bidId]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendBidReviewEmail({ to: notify.contact_email, tenderTitle: notify.title, status: "awarded", bidId });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/admin"); revalidatePath("/admin/tenders"); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?awarded=1`);
}

export async function declineFinancialEvaluationAction(formData: FormData) {
  const admin = await requireAdmin();
  const bidId = String(formData.get("bid_id") || "");
  const reason = decisionReason(formData, "financial_decline_reason");
  if (formData.get("confirm_financial_decline") !== "declined") throw new Error("Confirm the final financial decline decision.");
  const client = await getPool().connect();
  let notify: { contact_email: string; title: string } | null = null;
  try {
    await client.query("BEGIN");
    const bid = await client.query<{ status: string }>("SELECT status FROM bids WHERE id = $1 FOR UPDATE", [bidId]);
    if (bid.rows[0]?.status !== "financial_submitted") throw new Error("Only a submitted financial proposal can be declined.");
    await client.query("UPDATE bids SET status = 'financial_declined', financial_decision_reason = $1, financial_reviewed_at = now(), reviewed_at = now() WHERE id = $2", [reason, bidId]);
    notify = await notification(client, bidId);
    await client.query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'financial_evaluation_declined', 'bid', $2, $3)`, [admin.username, bidId, reason]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  if (notify) await sendBidReviewEmail({ to: notify.contact_email, tenderTitle: notify.title, status: "financial_declined", bidId, reason });
  revalidatePath(`/admin/bids/${bidId}`); revalidatePath("/contractor/dashboard");
  redirect(`/admin/bids/${bidId}?financial_declined=1`);
}
