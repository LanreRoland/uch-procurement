"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool, query } from "@/lib/cms/db";
import { requireContractor } from "@/lib/contractors/auth";
import { validateUpload } from "@/lib/upload";
import { sendBidAdminAlert, sendBidSubmittedEmail } from "@/lib/email/resend";

export async function startBidAction(formData: FormData) {
  const account = await requireContractor();
  const tenderId = String(formData.get("tender_id") || "");
  const profile = await query<{ status: string }>("SELECT status FROM contractor_profiles WHERE user_id = $1", [account.id]);
  if (profile.rows[0]?.status !== "approved") redirect("/contractor/dashboard?notice=verification-required");
  const tender = await query<{ status: string; opens_at: string; deadline: string }>("SELECT status, opens_at, deadline FROM tenders WHERE id = $1 AND published_at IS NOT NULL", [tenderId]);
  const item = tender.rows[0];
  if (!item || item.status !== "open" || new Date(item.opens_at) > new Date() || new Date(item.deadline) <= new Date()) throw new Error("This opportunity is not open for submissions.");
  const result = await query<{ id: string }>(
    `INSERT INTO bids (tender_id, contractor_id) VALUES ($1, $2)
     ON CONFLICT (tender_id, contractor_id) DO UPDATE SET updated_at = now()
     RETURNING id`, [tenderId, account.id],
  );
  redirect(`/contractor/bids/${result.rows[0].id}`);
}

export async function uploadBidDocumentAction(formData: FormData) {
  const account = await requireContractor();
  const bidId = String(formData.get("bid_id") || "");
  const requirementId = String(formData.get("requirement_id") || "");
  const file = await validateUpload(formData.get("document"));
  const bidResult = await query<{ status: string; deadline: string }>(
    `SELECT b.status, t.deadline FROM bids b JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1 AND b.contractor_id = $2`, [bidId, account.id],
  );
  const bid = bidResult.rows[0];
  if (!bid || !["draft", "clarification_required"].includes(bid.status)) throw new Error("This bid is locked and cannot be changed.");
  if (new Date(bid.deadline) <= new Date()) throw new Error("The submission deadline has passed.");
  const requirement = await query("SELECT 1 FROM tender_requirements r JOIN bids b ON b.tender_id = r.tender_id WHERE r.id = $1 AND b.id = $2", [requirementId, bidId]);
  if (!requirement.rowCount) throw new Error("That requirement does not belong to this bid.");
  await query(
    `INSERT INTO bid_documents (bid_id, requirement_id, original_name, mime_type, size_bytes, sha256, content)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (bid_id, requirement_id) DO UPDATE SET original_name = EXCLUDED.original_name, mime_type = EXCLUDED.mime_type,
       size_bytes = EXCLUDED.size_bytes, sha256 = EXCLUDED.sha256, content = EXCLUDED.content,
       review_status = 'pending', review_reason = NULL, reviewed_at = NULL, reviewed_by = NULL, uploaded_at = now()`,
    [bidId, requirementId, file.originalName, file.mime, file.size, file.sha256, file.bytes],
  );
  revalidatePath(`/contractor/bids/${bidId}`);
  redirect(`/contractor/bids/${bidId}?uploaded=1`);
}

export async function submitBidAction(formData: FormData) {
  const account = await requireContractor();
  const bidId = String(formData.get("bid_id") || "");
  const client = await getPool().connect();
  let receipt = "";
  let notification: { email: string; company: string; cac: string; tender: string } | null = null;
  try {
    await client.query("BEGIN");
    const bidResult = await client.query<{ status: string; deadline: string }>(
      `SELECT b.status, t.deadline FROM bids b JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1 AND b.contractor_id = $2 FOR UPDATE`, [bidId, account.id],
    );
    const bid = bidResult.rows[0];
    if (!bid || !["draft", "clarification_required"].includes(bid.status)) throw new Error("This bid has already been submitted.");
    if (new Date(bid.deadline) <= new Date()) throw new Error("The submission deadline has passed.");
    const missing = await client.query(
      `SELECT r.id FROM tender_requirements r JOIN bids b ON b.tender_id = r.tender_id
       LEFT JOIN bid_documents d ON d.bid_id = b.id AND d.requirement_id = r.id
       WHERE b.id = $1 AND r.required AND d.id IS NULL LIMIT 1`, [bidId],
    );
    if (missing.rowCount) throw new Error("Upload every required document before submitting.");
    receipt = `UCH-${new Date().getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
    await client.query("UPDATE bids SET status = 'submitted', receipt_no = COALESCE(receipt_no, $1), submitted_at = now() WHERE id = $2", [receipt, bidId]);
    const notificationResult = await client.query<{ contact_email: string; company_name: string; cac_number: string; title: string }>(`SELECT p.contact_email, p.company_name, p.cac_number, t.title FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`, [bidId]);
    const item = notificationResult.rows[0];
    notification = { email: item.contact_email, company: item.company_name, cac: item.cac_number, tender: item.title };
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('contractor', $1, 'bid_submitted', 'bid', $2, $3)`, [account.id, bidId, receipt],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  if (notification) {
    const messages: Promise<boolean>[] = [sendBidSubmittedEmail({ to: notification.email, companyName: notification.company, tenderTitle: notification.tender, receipt, bidId })];
    const procurementEmail = process.env.PROCUREMENT_NOTIFICATION_EMAIL;
    if (procurementEmail) messages.push(sendBidAdminAlert({ to: procurementEmail, companyName: notification.company, tenderTitle: notification.tender, receipt, bidId }));
    await Promise.all(messages);
  }
  revalidatePath("/contractor/dashboard");
  redirect(`/contractor/bids/${bidId}?submitted=1`);
}
