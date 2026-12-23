import { getPool, query } from "@/lib/cms/db";
import type { ContractorDocument, ContractorProfile, ContractorStatus } from "@/lib/contractors/types";
import { sendRegistrationDecisionEmail } from "@/lib/email/brevo";

export interface ContractorRegistrationSummary extends ContractorProfile {
  account_email: string;
  document_count: number;
  bid_count: number;
  submitted_bid_count: number;
}

export async function listContractorRegistrations(): Promise<ContractorRegistrationSummary[]> {
  const { rows } = await query<ContractorProfile & { account_email: string; document_count: string; bid_count: string; submitted_bid_count: string }>(
    `SELECT p.*, a.email AS account_email,
            count(DISTINCT d.id)::text AS document_count,
            count(DISTINCT b.id)::text AS bid_count,
            count(DISTINCT b.id) FILTER (WHERE b.status IN ('technical_submitted','technical_approved','technical_declined','financial_draft','financial_submitted','financial_declined','awarded'))::text AS submitted_bid_count
     FROM contractor_profiles p
     JOIN contractor_accounts a ON a.id = p.user_id
     LEFT JOIN contractor_documents d ON d.user_id = p.user_id
     LEFT JOIN bids b ON b.contractor_id = p.user_id
     GROUP BY p.user_id, a.email
     ORDER BY p.updated_at DESC`,
  );
  return rows.map((row) => ({
    ...row,
    document_count: Number(row.document_count),
    bid_count: Number(row.bid_count),
    submitted_bid_count: Number(row.submitted_bid_count),
  }));
}

export async function getContractorRegistration(userId: string) {
  const [profileResult, documentResult] = await Promise.all([
    query<ContractorProfile>("SELECT * FROM contractor_profiles WHERE user_id = $1 LIMIT 1", [userId]),
    query<ContractorDocument>(
      `SELECT id, user_id, document_type, storage_path, original_name, mime_type, size_bytes, sha256, uploaded_at
       FROM contractor_documents WHERE user_id = $1 AND document_type = 'cac_certificate' LIMIT 1`,
      [userId],
    ),
  ]);
  return { profile: profileResult.rows[0] ?? null, document: documentResult.rows[0] ?? null };
}

export async function getContractorDocumentContent(userId: string) {
  const { rows } = await query<{ original_name: string; mime_type: string; content: Buffer }>(
    `SELECT original_name, mime_type, content
     FROM contractor_documents WHERE user_id = $1 AND document_type = 'cac_certificate' LIMIT 1`,
    [userId],
  );
  return rows[0] ?? null;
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

  const client = await getPool().connect();
  let profile: { company_name: string; contact_email: string };
  try {
    await client.query("BEGIN");
    const current = await client.query<{ status: string; company_name: string; contact_email: string }>(
      "SELECT status, company_name, contact_email FROM contractor_profiles WHERE user_id = $1 FOR UPDATE",
      [input.userId],
    );
    const registration = current.rows[0];
    if (!registration) throw new Error("This contractor registration was not found.");
    if (registration.status !== "pending_review") throw new Error("This registration is no longer awaiting review.");

    await client.query(
      `UPDATE contractor_profiles
       SET status = $1, review_reason = $2, reviewed_at = now(), reviewed_by = $3
       WHERE user_id = $4`,
      [input.decision, reason || null, input.reviewer, input.userId],
    );
    const eventType = {
      approved: "registration_approved",
      correction_required: "correction_requested",
      declined: "registration_declined",
    }[input.decision];
    await client.query(
      `INSERT INTO contractor_audit_events (user_id, event_type, actor_type, detail)
       VALUES ($1, $2, 'administrator', $3)`,
      [input.userId, eventType, reason || null],
    );
    await client.query("COMMIT");
    profile = registration;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  await sendRegistrationDecisionEmail({
    to: profile.contact_email,
    companyName: profile.company_name,
    decision: input.decision,
    reason: reason || null,
  });
}
