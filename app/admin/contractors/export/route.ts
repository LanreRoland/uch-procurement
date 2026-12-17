import { requireAdmin } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";
import { createConfidentialAdminReport, pdfResponse } from "@/lib/pdf/admin-report";

export async function GET() {
  const admin = await requireAdmin();
  const result = await query<{
    company_name: string; cac_number: string; contact_name: string; contact_email: string;
    contact_phone: string; status: string; document_count: string; submitted_at: string | null;
  }>(
    `SELECT p.company_name, p.cac_number, p.contact_name, p.contact_email, p.contact_phone,
            p.status, count(d.id)::text AS document_count, p.submitted_at
     FROM contractor_profiles p
     LEFT JOIN contractor_documents d ON d.user_id = p.user_id
     GROUP BY p.user_id
     ORDER BY p.company_name`,
  );
  const report = await createConfidentialAdminReport({
    title: "Contractor Register",
    subtitle: `${result.rows.length} contractor record${result.rows.length === 1 ? "" : "s"}`,
    filename: `uch-contractors-${new Date().toISOString().slice(0, 10)}.pdf`,
    generatedBy: admin.username,
    columns: [
      { label: "Company", width: 140 }, { label: "CAC", width: 70 }, { label: "Contact", width: 100 },
      { label: "Email", width: 145 }, { label: "Phone", width: 85 }, { label: "Status", width: 85 },
      { label: "Docs", width: 40 }, { label: "Submitted", width: 105 },
    ],
    rows: result.rows.map((item) => [
      item.company_name, item.cac_number, item.contact_name, item.contact_email, item.contact_phone,
      item.status.replaceAll("_", " "), item.document_count, item.submitted_at ? new Date(item.submitted_at).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" }) : "Not submitted",
    ]),
  });
  return pdfResponse(report);
}
