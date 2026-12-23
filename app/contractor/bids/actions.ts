"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool, query } from "@/lib/cms/db";
import { requireApprovedContractor } from "@/lib/contractors/auth";
import { isUuid } from "@/lib/contractors/redirect";
import { validateProposalUpload, validateUpload } from "@/lib/upload";
import { sendBidAdminAlert, sendBidReviewEmail, sendBidSubmittedEmail, sendDocumentsAdminAlert, sendDocumentsSubmittedEmail } from "@/lib/email/brevo";

export async function startBidAction(formData: FormData) {
  const tenderId = String(formData.get("tender_id") || "");
  if (!isUuid(tenderId)) throw new Error("Select a valid procurement opportunity.");
  const account = await requireApprovedContractor(`/tenders/${tenderId}`);
  const result = await query<{ id: string }>(
    `INSERT INTO bids (tender_id, contractor_id)
     SELECT t.id, $2 FROM tenders t
     WHERE t.id = $1 AND t.status = 'open' AND t.published_at IS NOT NULL AND t.opens_at <= now() AND t.deadline > now()
       AND EXISTS (SELECT 1 FROM contractor_profiles p WHERE p.user_id = $2 AND p.status = 'approved')
     ON CONFLICT (tender_id, contractor_id) DO UPDATE SET updated_at = now() RETURNING id`,
    [tenderId, account.id],
  );
  if (!result.rows[0]) redirect(`/tenders/${tenderId}?notice=not-open`);
  redirect(`/contractor/bids/${result.rows[0].id}`);
}

export async function uploadBidDocumentAction(formData: FormData) {
  const account = await requireApprovedContractor();
  const bidId = String(formData.get("bid_id") || "");
  const requirementId = String(formData.get("requirement_id") || "");
  const file = await validateUpload(formData.get("document"));
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const bidResult = await client.query<{ status: string; deadline: string }>(
      `SELECT b.status, t.deadline FROM bids b
       JOIN tenders t ON t.id = b.tender_id
       JOIN contractor_profiles p ON p.user_id = b.contractor_id
       WHERE b.id = $1 AND b.contractor_id = $2 AND p.status = 'approved'
         AND t.status = 'open' AND t.published_at IS NOT NULL AND t.opens_at <= now() AND t.deadline > now()
       FOR UPDATE OF b, t, p`,
      [bidId, account.id],
    );
    const bid = bidResult.rows[0];
    if (!bid || !["document_draft", "documents_declined"].includes(bid.status)) throw new Error("Supporting documents are locked and cannot be changed.");
    if (new Date(bid.deadline) <= new Date()) throw new Error("The submission deadline has passed.");
    const requirement = await client.query("SELECT 1 FROM tender_requirements r JOIN bids b ON b.tender_id = r.tender_id WHERE r.id = $1 AND b.id = $2", [requirementId, bidId]);
    if (!requirement.rowCount) throw new Error("That requirement does not belong to this submission.");
    await client.query(
      `INSERT INTO bid_documents (bid_id, requirement_id, original_name, mime_type, size_bytes, sha256, content)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (bid_id, requirement_id) DO UPDATE SET original_name = EXCLUDED.original_name, mime_type = EXCLUDED.mime_type,
         size_bytes = EXCLUDED.size_bytes, sha256 = EXCLUDED.sha256, content = EXCLUDED.content,
         review_status = 'pending', review_reason = NULL, reviewed_at = NULL, reviewed_by = NULL, uploaded_at = now()`,
      [bidId, requirementId, file.originalName, file.mime, file.size, file.sha256, file.bytes],
    );
    if (bid.status === "documents_declined") {
      await client.query("UPDATE bids SET status = 'document_draft', document_receipt_no = NULL, documents_submitted_at = NULL, documents_reviewed_at = NULL, documents_decision_reason = NULL WHERE id = $1", [bidId]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath(`/contractor/bids/${bidId}`);
  redirect(`/contractor/bids/${bidId}?uploaded=1`);
}

export async function submitDocumentsAction(formData: FormData) {
  const account = await requireApprovedContractor();
  const bidId = String(formData.get("bid_id") || "");
  const client = await getPool().connect();
  let receipt = "";
  let notification: { email: string; company: string; tender: string } | null = null;
  try {
    await client.query("BEGIN");
    const bidResult = await client.query<{ status: string; deadline: string }>(
      `SELECT b.status, t.deadline FROM bids b
       JOIN tenders t ON t.id = b.tender_id
       JOIN contractor_profiles p ON p.user_id = b.contractor_id
       WHERE b.id = $1 AND b.contractor_id = $2 AND p.status = 'approved'
         AND t.status = 'open' AND t.published_at IS NOT NULL AND t.opens_at <= now() AND t.deadline > now()
       FOR UPDATE OF b, t, p`,
      [bidId, account.id],
    );
    const bid = bidResult.rows[0];
    if (!bid || !["document_draft", "documents_declined"].includes(bid.status)) throw new Error("The supporting documents are not available for submission.");
    if (new Date(bid.deadline) <= new Date()) throw new Error("The submission deadline has passed.");
    const missing = await client.query(
      `SELECT r.id FROM tender_requirements r JOIN bids b ON b.tender_id = r.tender_id
       LEFT JOIN bid_documents d ON d.bid_id = b.id AND d.requirement_id = r.id
       WHERE b.id = $1 AND r.required AND d.id IS NULL LIMIT 1`,
      [bidId],
    );
    if (missing.rowCount) throw new Error("Upload every required supporting document before submitting them for review.");
    receipt = `UCH-DOC-${new Date().getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
    await client.query(
      "UPDATE bids SET status = 'documents_submitted', document_receipt_no = $1, documents_submitted_at = now(), documents_reviewed_at = NULL, documents_decision_reason = NULL WHERE id = $2",
      [receipt, bidId],
    );
    const result = await client.query<{ contact_email: string; company_name: string; title: string }>(
      `SELECT p.contact_email, p.company_name, t.title FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`,
      [bidId],
    );
    const item = result.rows[0];
    notification = { email: item.contact_email, company: item.company_name, tender: item.title };
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('contractor', $1, 'supporting_documents_submitted', 'bid', $2, $3)`,
      [account.id, bidId, receipt],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  if (notification) {
    const sends: Promise<boolean>[] = [sendDocumentsSubmittedEmail({ to: notification.email, companyName: notification.company, tenderTitle: notification.tender, receipt, bidId })];
    const procurementEmail = process.env.PROCUREMENT_NOTIFICATION_EMAIL;
    if (procurementEmail) sends.push(sendDocumentsAdminAlert({ to: procurementEmail, companyName: notification.company, tenderTitle: notification.tender, receipt, bidId }));
    await Promise.all(sends);
  }
  revalidatePath("/contractor/dashboard");
  redirect(`/contractor/bids/${bidId}?documents_submitted=1`);
}

export async function uploadBidProposalAction(formData: FormData) {
  const account = await requireApprovedContractor();
  const bidId = String(formData.get("bid_id") || "");
  const proposalType = String(formData.get("proposal_type") || "");
  if (!['technical', 'financial'].includes(proposalType)) throw new Error("Select a valid proposal type.");
  const file = await validateProposalUpload(formData.get("proposal"));
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ status: string; deadline: string }>(
      `SELECT b.status, t.deadline FROM bids b
       JOIN tenders t ON t.id = b.tender_id
       JOIN contractor_profiles p ON p.user_id = b.contractor_id
       WHERE b.id = $1 AND b.contractor_id = $2 AND p.status = 'approved'
         AND t.status = 'open' AND t.published_at IS NOT NULL AND t.opens_at <= now() AND t.deadline > now()
       FOR UPDATE OF b, t, p`,
      [bidId, account.id],
    );
    const bid = result.rows[0];
    const allowedStatuses = proposalType === "technical"
      ? ["documents_approved", "technical_draft", "technical_declined"]
      : ["technical_approved", "financial_draft", "financial_declined"];
    if (!bid || !allowedStatuses.includes(bid.status)) throw new Error(`${proposalType === "technical" ? "Technical" : "Financial"} proposal uploads are not currently available.`);
    if (new Date(bid.deadline) <= new Date()) throw new Error("The final bid submission deadline has passed.");
    await client.query(
      `INSERT INTO bid_proposal_documents (bid_id, proposal_type, original_name, mime_type, size_bytes, sha256, content)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (bid_id, proposal_type) DO UPDATE SET original_name = EXCLUDED.original_name, mime_type = EXCLUDED.mime_type,
         size_bytes = EXCLUDED.size_bytes, sha256 = EXCLUDED.sha256, content = EXCLUDED.content, uploaded_at = now()`,
      [bidId, proposalType, file.originalName, file.mime, file.size, file.sha256, file.bytes],
    );
    await client.query(
      proposalType === "technical"
        ? "UPDATE bids SET status = 'technical_draft', technical_decision_reason = NULL WHERE id = $1"
        : "UPDATE bids SET status = 'financial_draft', financial_decision_reason = NULL WHERE id = $1",
      [bidId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath(`/contractor/bids/${bidId}`);
  redirect(`/contractor/bids/${bidId}?proposal=${proposalType}`);
}

export async function submitTechnicalProposalAction(formData: FormData) {
  const account = await requireApprovedContractor();
  const bidId = String(formData.get("bid_id") || "");
  if (formData.get("confirm_technical_submission") !== "technical") throw new Error("Confirm the technical proposal submission.");
  const client = await getPool().connect();
  let receipt = "";
  let notification: { email: string; company: string; tender: string } | null = null;
  try {
    await client.query("BEGIN");
    const result = await client.query<{ status: string; deadline: string }>(
      `SELECT b.status, t.deadline FROM bids b
       JOIN tenders t ON t.id = b.tender_id
       JOIN contractor_profiles p ON p.user_id = b.contractor_id
       WHERE b.id = $1 AND b.contractor_id = $2 AND p.status = 'approved'
         AND t.status = 'open' AND t.published_at IS NOT NULL AND t.opens_at <= now() AND t.deadline > now()
       FOR UPDATE OF b, t, p`,
      [bidId, account.id],
    );
    const bid = result.rows[0];
    if (!bid || !["technical_draft", "technical_declined"].includes(bid.status)) throw new Error("The technical proposal is not ready for submission.");
    if (new Date(bid.deadline) <= new Date()) throw new Error("The technical proposal deadline has passed.");
    const proposal = await client.query("SELECT 1 FROM bid_proposal_documents WHERE bid_id = $1 AND proposal_type = 'technical'", [bidId]);
    if (proposal.rowCount !== 1) throw new Error("Upload the Technical Proposal PDF before submitting it for evaluation.");
    receipt = `UCH-TECH-${new Date().getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
    await client.query(
      "UPDATE bids SET status = 'technical_submitted', technical_receipt_no = $1, technical_submitted_at = now(), technical_reviewed_at = NULL, technical_decision_reason = NULL WHERE id = $2",
      [receipt, bidId],
    );
    const detail = await client.query<{ contact_email: string; company_name: string; title: string }>(
      `SELECT p.contact_email, p.company_name, t.title FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`,
      [bidId],
    );
    const item = detail.rows[0];
    notification = { email: item.contact_email, company: item.company_name, tender: item.title };
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('contractor', $1, 'technical_proposal_submitted', 'bid', $2, $3)`,
      [account.id, bidId, receipt],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  if (notification) {
    const sends: Promise<boolean>[] = [sendBidReviewEmail({ to: notification.email, tenderTitle: notification.tender, status: "technical_submitted", bidId })];
    const procurementEmail = process.env.PROCUREMENT_NOTIFICATION_EMAIL;
    if (procurementEmail) sends.push(sendBidAdminAlert({ to: procurementEmail, companyName: notification.company, tenderTitle: notification.tender, receipt, bidId }));
    await Promise.all(sends);
  }
  revalidatePath("/contractor/dashboard");
  redirect(`/contractor/bids/${bidId}?technical_submitted=1`);
}

export async function submitFinancialProposalAction(formData: FormData) {
  const account = await requireApprovedContractor();
  const bidId = String(formData.get("bid_id") || "");
  if (formData.get("confirm_financial_submission") !== "financial") throw new Error("Confirm that the financial proposal is final.");
  const client = await getPool().connect();
  let receipt = "";
  let notification: { email: string; company: string; tender: string } | null = null;
  try {
    await client.query("BEGIN");
    const result = await client.query<{ status: string; deadline: string }>(
      `SELECT b.status, t.deadline FROM bids b
       JOIN tenders t ON t.id = b.tender_id
       JOIN contractor_profiles p ON p.user_id = b.contractor_id
       WHERE b.id = $1 AND b.contractor_id = $2 AND p.status = 'approved'
         AND t.status = 'open' AND t.published_at IS NOT NULL AND t.opens_at <= now() AND t.deadline > now()
       FOR UPDATE OF b, t, p`,
      [bidId, account.id],
    );
    const bid = result.rows[0];
    if (!bid || !["financial_draft", "financial_declined"].includes(bid.status)) throw new Error("The financial proposal is not ready for final submission.");
    if (new Date(bid.deadline) <= new Date()) throw new Error("The financial proposal deadline has passed.");
    const proposal = await client.query("SELECT 1 FROM bid_proposal_documents WHERE bid_id = $1 AND proposal_type = 'financial'", [bidId]);
    if (proposal.rowCount !== 1) throw new Error("Upload the Financial Proposal PDF before final submission.");
    receipt = `UCH-FIN-${new Date().getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
    await client.query(
      "UPDATE bids SET status = 'financial_submitted', receipt_no = $1, submitted_at = now(), financial_submitted_at = now(), financial_reviewed_at = NULL, financial_decision_reason = NULL WHERE id = $2",
      [receipt, bidId],
    );
    const detail = await client.query<{ contact_email: string; company_name: string; title: string }>(
      `SELECT p.contact_email, p.company_name, t.title FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`,
      [bidId],
    );
    const item = detail.rows[0];
    notification = { email: item.contact_email, company: item.company_name, tender: item.title };
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('contractor', $1, 'financial_proposal_submitted', 'bid', $2, $3)`,
      [account.id, bidId, receipt],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  if (notification) {
    const sends: Promise<boolean>[] = [sendBidSubmittedEmail({ to: notification.email, companyName: notification.company, tenderTitle: notification.tender, receipt, bidId })];
    const procurementEmail = process.env.PROCUREMENT_NOTIFICATION_EMAIL;
    if (procurementEmail) sends.push(sendBidAdminAlert({ to: procurementEmail, companyName: notification.company, tenderTitle: notification.tender, receipt, bidId }));
    await Promise.all(sends);
  }
  revalidatePath("/contractor/dashboard");
  redirect(`/contractor/bids/${bidId}?financial_submitted=1`);
}
