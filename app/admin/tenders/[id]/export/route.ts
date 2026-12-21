import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";
import { createConfidentialAdminReport, pdfResponse } from "@/lib/pdf/admin-report";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const tenderResult = await query<{ title: string; reference_no: string }>("SELECT title, reference_no FROM tenders WHERE id = $1", [id]);
  const tender = tenderResult.rows[0];
  if (!tender) notFound();
  const result = await query<{
    company_name: string; cac_number: string; receipt_no: string | null; status: string;
    document_count: string; requirement_count: string; submitted_at: string | null; contact_email: string;
  }>(
    `SELECT p.company_name, p.cac_number, p.contact_email,
            COALESCE(b.receipt_no, b.document_receipt_no) AS receipt_no, b.status,
            COALESCE(b.submitted_at, b.documents_submitted_at) AS submitted_at,
            count(d.id)::text AS document_count,
            (SELECT count(*)::text FROM tender_requirements r WHERE r.tender_id = b.tender_id AND r.required) AS requirement_count
     FROM bids b
     JOIN contractor_profiles p ON p.user_id = b.contractor_id
     LEFT JOIN bid_documents d ON d.bid_id = b.id
     WHERE b.tender_id = $1
     GROUP BY b.id, p.company_name, p.cac_number, p.contact_email
     ORDER BY COALESCE(b.submitted_at, b.documents_submitted_at) DESC NULLS LAST`,
    [id],
  );
  const report = await createConfidentialAdminReport({
    title: "Tender Submission Register",
    subtitle: `${tender.reference_no} · ${tender.title} · ${result.rows.length} bid record${result.rows.length === 1 ? "" : "s"}`,
    filename: `uch-${tender.reference_no.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-bids.pdf`,
    generatedBy: admin.username,
    columns: [
      { label: "Company", width: 135 }, { label: "CAC", width: 80 }, { label: "Contact email", width: 155 },
      { label: "Receipt", width: 105 }, { label: "Status", width: 85 }, { label: "Docs", width: 50 },
      { label: "Submitted", width: 160 },
    ],
    rows: result.rows.map((item) => [
      item.company_name, item.cac_number, item.contact_email, item.receipt_no || "Draft", item.status.replaceAll("_", " "),
      `${item.document_count}/${item.requirement_count}`, item.submitted_at ? new Date(item.submitted_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }) : "Not submitted",
    ]),
  });
  return pdfResponse(report);
}
