import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { BidStatusBadge } from "@/components/AdminStatusBadge";
import { requireAdmin } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";
import { formatPortalDate } from "@/lib/procurement";
import { acceptCompleteBidAction, declineCompleteBidAction } from "@/app/admin/bids/actions";
import SecureDocumentPreview from "@/components/SecureDocumentPreview";
import BidMessageCentre, { type BidMessage } from "@/components/BidMessageCentre";
import { markAdminMessagesReadAction, sendAdminBidMessageAction } from "@/app/messages/actions";

interface BidView {
  id: string; tender_id: string; status: string; receipt_no: string | null; submitted_at: string | null;
  company_name: string; cac_number: string; tender_title: string; reference_no: string;
  decision_reason: string | null;
  required_count: number; uploaded_count: number;
}

interface DocumentView {
  id: string; original_name: string; mime_type: string; size_bytes: number;
  requirement_title: string; requirement_description: string;
}

export default async function AdminBidReviewPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ accepted?: string; declined?: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const queryParams = await searchParams;
  const [bidResult, documentResult, messagesResult] = await Promise.all([
    query<BidView>(
      `SELECT b.id, b.tender_id, b.status, b.receipt_no, b.submitted_at, b.decision_reason,
              p.company_name, p.cac_number, t.title AS tender_title, t.reference_no,
              (SELECT count(*)::int FROM tender_requirements r WHERE r.tender_id = b.tender_id AND r.required) AS required_count,
              (SELECT count(*)::int FROM bid_documents d JOIN tender_requirements r ON r.id = d.requirement_id WHERE d.bid_id = b.id AND r.required) AS uploaded_count
       FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id
       JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`,
      [id],
    ),
    query<DocumentView>(
      `SELECT d.id, d.original_name, d.mime_type, d.size_bytes,
              r.title AS requirement_title, r.description AS requirement_description
       FROM bid_documents d JOIN tender_requirements r ON r.id = d.requirement_id
       WHERE d.bid_id = $1 ORDER BY r.sort_order`,
      [id],
    ),
    query<BidMessage>(
      `SELECT id, sender_type, sender_id, body, created_at
       FROM bid_messages WHERE bid_id = $1 ORDER BY created_at, id`,
      [id],
    ),
  ]);
  const bid = bidResult.rows[0];
  if (!bid) notFound();
  const complete = bid.required_count > 0 && bid.uploaded_count === bid.required_count;
  const awaitingFinalDecision = Boolean(bid.submitted_at && ["submitted", "under_review", "clarification_required"].includes(bid.status));

  return <AdminShell username={admin.username}>
    <Link href={`/admin/tenders/${bid.tender_id}`} className="text-sm font-semibold text-uch-green hover:underline">Back to tender</Link>
    <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div><p className="eyebrow">Bid review · {bid.reference_no}</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">{bid.company_name}</h1><p className="mt-2 text-sm text-slate-600">CAC {bid.cac_number} · {bid.receipt_no || "Draft"}{bid.submitted_at ? ` · Submitted ${formatPortalDate(bid.submitted_at)}` : ""}</p><p className="mt-1 text-sm font-medium text-slate-800">{bid.tender_title}</p></div>
      <BidStatusBadge status={bid.status} />
    </div>

    {queryParams.accepted && <div role="status" className="mt-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-950"><CheckCircle2 size={19} /> Final acceptance recorded. All documents and the bid are approved.</div>}
    {queryParams.declined && <div role="status" className="mt-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900"><XCircle size={19} /> Final decline decision recorded and the contractor has been notified.</div>}
    {bid.status === "declined" && bid.decision_reason && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"><p className="font-bold">Final decline reason</p><p className="mt-2 whitespace-pre-wrap leading-6">{bid.decision_reason}</p></div>}

    {awaitingFinalDecision && <section className="mt-8 grid gap-5 xl:grid-cols-2">
      {complete && <form action={acceptCompleteBidAction} className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-6">
        <input type="hidden" name="bid_id" value={bid.id} />
        <div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white"><ShieldCheck size={21} /></span><div><h2 className="font-display text-xl font-bold text-emerald-950">Final acceptance</h2><p className="mt-1 text-sm leading-6 text-emerald-900">Accept the complete bid after previewing all {bid.required_count} required documents.</p></div></div>
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-200 bg-white p-4 text-sm leading-6 text-slate-700"><input type="checkbox" name="confirm_final_acceptance" value="accepted" required className="mt-1 h-4 w-4 shrink-0 accent-emerald-700" /><span>I have reviewed the complete submission and confirm final acceptance of this bid.</span></label>
        <button className="btn-primary mt-5" type="submit"><CheckCircle2 size={17} /> Accept complete bid</button>
      </form>}
      <form action={declineCompleteBidAction} className="rounded-2xl border border-red-200 bg-red-50/80 p-6">
        <input type="hidden" name="bid_id" value={bid.id} />
        <div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-700 text-white"><XCircle size={21} /></span><div><h2 className="font-display text-xl font-bold text-red-950">Final decline</h2><p className="mt-1 text-sm leading-6 text-red-900">Decline the complete bid and provide the contractor with a clear reason.</p></div></div>
        <label className="form-label mt-5" htmlFor="decline-reason">Decline reason</label><textarea id="decline-reason" name="decline_reason" required minLength={10} maxLength={2000} rows={4} className="form-input resize-none" placeholder="Explain why the complete bid is being declined…" />
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-red-200 bg-white p-4 text-sm leading-6 text-slate-700"><input type="checkbox" name="confirm_final_decline" value="declined" required className="mt-1 h-4 w-4 shrink-0 accent-red-700" /><span>I confirm this is the final decline decision for the complete bid.</span></label>
        <button className="mt-5 inline-flex items-center gap-2 rounded-lg bg-red-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-800" type="submit"><XCircle size={17} /> Decline complete bid</button>
      </form>
    </section>}

    <BidMessageCentre bidId={bid.id} role="administrator" messages={messagesResult.rows} contractorName={bid.company_name} sendAction={sendAdminBidMessageAction} markReadAction={markAdminMessagesReadAction} />

    <div className="mt-8 space-y-5">{documentResult.rows.map((document, index) => <article key={document.id} className="glass-card p-6"><p className="text-xs font-bold uppercase tracking-wider text-uch-green">Requirement {index + 1}</p><h2 className="mt-1 text-lg font-bold text-slate-950">{document.requirement_title}</h2>{document.requirement_description && <p className="mt-1 text-sm text-slate-600">{document.requirement_description}</p>}<p className="mt-4 text-xs text-slate-500">{document.mime_type} · {(document.size_bytes / 1024).toFixed(1)} KB · Private document</p><SecureDocumentPreview src={`/admin/bids/${bid.id}/documents/${document.id}`} mimeType={document.mime_type} fileName={document.original_name} /></article>)}</div>
  </AdminShell>;
}
