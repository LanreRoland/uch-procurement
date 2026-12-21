import { requireAdmin } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";
import { createConfidentialAdminReport, pdfResponse } from "@/lib/pdf/admin-report";

export async function GET() {
  const admin = await requireAdmin();
  const result = await query<{
    company_name: string; title: string; reference_no: string; receipt_no: string | null;
    status: string; document_count: string; requirement_count: string; submitted_at: string | null; cac_number: string;
  }>(
    `SELECT p.company_name, p.cac_number, t.title, t.reference_no,
            COALESCE(b.receipt_no, b.document_receipt_no) AS receipt_no, b.status,
            COALESCE(b.submitted_at, b.documents_submitted_at) AS submitted_at,
            count(d.id)::text AS document_count,
            (SELECT count(*)::text FROM tender_requirements r WHERE r.tender_id = b.tender_id AND r.required) AS requirement_count
     FROM bids b
     JOIN contractor_profiles p ON p.user_id = b.contractor_id
     JOIN tenders t ON t.id = b.tender_id
     LEFT JOIN bid_documents d ON d.bid_id = b.id
     GROUP BY b.id, p.company_name, p.cac_number, t.title, t.reference_no
     ORDER BY COALESCE(b.submitted_at, b.documents_submitted_at) DESC NULLS LAST, b.created_at DESC`,
  );
  const report = await createConfidentialAdminReport({
    title: "All Bid Submissions",
    subtitle: `${result.rows.length} procurement record${result.rows.length === 1 ? "" : "s"}, covering document review and final bids`,
    filename: `uch-all-bids-${new Date().toISOString().slice(0, 10)}.pdf`,
    generatedBy: admin.username,
    columns: [
      { label: "Company", width: 120 }, { label: "Opportunity", width: 150 }, { label: "Reference", width: 80 },
      { label: "Receipt", width: 100 }, { label: "Status", width: 80 }, { label: "Docs", width: 50 },
      { label: "Submitted", width: 100 }, { label: "CAC", width: 90 },
    ],
    rows: result.rows.map((item) => [
      item.company_name, item.title, item.reference_no, item.receipt_no || "Draft", item.status.replaceAll("_", " "),
      `${item.document_count}/${item.requirement_count}`, item.submitted_at ? new Date(item.submitted_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }) : "Not submitted", item.cac_number,
    ]),
  });
  return pdfResponse(report);
}
