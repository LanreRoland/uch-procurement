import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock3, FileUp, Home, LockKeyhole } from "lucide-react";
import { requireContractor } from "@/lib/contractors/auth";
import { query } from "@/lib/cms/db";
import { formatPortalDate } from "@/lib/procurement";
import { submitBidAction, uploadBidDocumentAction } from "@/app/contractor/bids/actions";
import UCHLogo from "@/components/UCHLogo";
import SecureDocumentPreview from "@/components/SecureDocumentPreview";
import BidMessageCentre, { type BidMessage } from "@/components/BidMessageCentre";
import { markContractorMessagesReadAction, sendContractorBidMessageAction } from "@/app/messages/actions";

interface BidInfo { id: string; status: string; receipt_no: string | null; submitted_at: string | null; tender_id: string; title: string; reference_no: string; deadline: string; }
interface RequirementRow { id: string; title: string; description: string; required: boolean; document_id: string | null; original_name: string | null; mime_type: string | null; review_status: string | null; review_reason: string | null; }

export default async function BidWorkspacePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ uploaded?: string; submitted?: string }> }) {
  const account = await requireContractor();
  const { id } = await params;
  const queryParams = await searchParams;
  const [bidResult, requirementResult, messagesResult] = await Promise.all([
    query<BidInfo>(`SELECT b.id, b.status, b.receipt_no, b.submitted_at, b.tender_id, t.title, t.reference_no, t.deadline FROM bids b JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1 AND b.contractor_id = $2`, [id, account.id]),
    query<RequirementRow>(`SELECT r.id, r.title, r.description, r.required, d.id AS document_id, d.original_name, d.mime_type, d.review_status, d.review_reason FROM tender_requirements r JOIN bids b ON b.tender_id = r.tender_id LEFT JOIN bid_documents d ON d.bid_id = b.id AND d.requirement_id = r.id WHERE b.id = $1 AND b.contractor_id = $2 ORDER BY r.sort_order`, [id, account.id]),
    query<BidMessage>(`SELECT m.id, m.sender_type, m.sender_id, m.body, m.created_at
      FROM bid_messages m JOIN bids b ON b.id = m.bid_id
      WHERE m.bid_id = $1 AND b.contractor_id = $2
      ORDER BY m.created_at, m.id`, [id, account.id]),
  ]);
  const bid = bidResult.rows[0];
  if (!bid) notFound();
  const editable = ["draft", "clarification_required"].includes(bid.status) && new Date(bid.deadline) > new Date();
  const complete = requirementResult.rows.filter((item) => item.required).every((item) => item.document_id);
  return <main className="portal-shell min-h-screen"><header className="portal-topbar"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6"><UCHLogo href="/contractor/dashboard" className="h-11" /><div className="flex items-center gap-3"><Link href="/" className="home-link-dark"><Home size={15} aria-hidden="true" /> Home</Link><Link href="/contractor/dashboard" className="text-sm font-semibold text-white/80 hover:text-white">Dashboard</Link></div></div></header><div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
    <Link href="/contractor/dashboard" className="text-sm font-semibold text-uch-green hover:underline">Back to dashboard</Link>
    <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div><p className="eyebrow">Bid workspace · {bid.reference_no}</p><h1 className="mt-2 max-w-4xl font-display text-3xl font-bold text-slate-950">{bid.title}</h1><p className="mt-2 text-sm text-slate-600">Deadline: {formatPortalDate(bid.deadline)}</p></div><span className="status-pill">{bid.status.replaceAll("_", " ")}</span></div>
    {queryParams.uploaded && <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">Document saved securely.</div>}
    {queryParams.submitted && <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950"><div className="flex gap-3"><CheckCircle2 className="shrink-0" /><div><p className="font-bold">Bid submitted successfully</p><p className="mt-1 text-sm">Receipt: {bid.receipt_no}. Your submission is now locked for review.</p></div></div></div>}
    <section className="glass-card mt-8 p-6 sm:p-8"><div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-xl font-bold text-slate-950">Submission checklist</h2><p className="mt-1 text-sm text-slate-600">Upload one valid PDF, JPEG, or PNG for every required item. Maximum 5 MB each.</p></div><p className="text-sm font-bold text-uch-green">{requirementResult.rows.filter((item) => item.document_id).length}/{requirementResult.rows.length} uploaded</p></div><div className="mt-6 space-y-4">{requirementResult.rows.map((item, index) => <article key={item.id} className="rounded-2xl border border-slate-200 bg-white/80 p-5"><div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-uch-green text-sm font-bold text-white">{index + 1}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-950">{item.title}</h3>{item.document_id && <span className="status-pill bg-emerald-100 text-emerald-800">uploaded</span>}{item.review_status && item.review_status !== "pending" && <span className="status-pill">{item.review_status.replaceAll("_", " ")}</span>}</div>{item.description && <p className="mt-1 text-sm text-slate-600">{item.description}</p>}{item.original_name && <p className="mt-3 text-sm font-medium text-slate-800">{item.original_name}</p>}{item.document_id && item.mime_type && item.original_name && <SecureDocumentPreview src={`/contractor/bids/${bid.id}/documents/${item.document_id}`} mimeType={item.mime_type} fileName={item.original_name} />}{item.review_reason && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950"><strong>Reviewer feedback:</strong> {item.review_reason}</p>}{editable && <form action={uploadBidDocumentAction} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"><input type="hidden" name="bid_id" value={bid.id} /><input type="hidden" name="requirement_id" value={item.id} /><div className="flex-1"><label className="form-label" htmlFor={`document-${item.id}`}>{item.document_id ? "Replace document" : "Choose document"}</label><input id={`document-${item.id}`} name="document" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required className="form-input file:mr-3 file:rounded-md file:border-0 file:bg-uch-green-light file:px-3 file:py-1.5 file:font-semibold file:text-uch-green" /></div><button className="btn-secondary shrink-0" type="submit"><FileUp size={16} /> Upload</button></form>}</div></div></article>)}</div>
      {editable ? <form action={submitBidAction} className="mt-7 flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between"><input type="hidden" name="bid_id" value={bid.id} /><p className="flex items-center gap-2 text-sm text-slate-600">{complete ? <CheckCircle2 size={18} className="text-emerald-700" /> : <Clock3 size={18} className="text-amber-700" />}{complete ? "All required documents are ready." : "Complete every required upload before submitting."}</p><button disabled={!complete} className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-45" type="submit">Submit final bid</button></form> : <div className="mt-7 flex items-center gap-3 rounded-xl bg-slate-100 p-4 text-sm text-slate-700"><LockKeyhole size={18} /> This bid is locked. Documents can only change when clarification is requested.</div>}
    </section>
    <BidMessageCentre bidId={bid.id} role="contractor" messages={messagesResult.rows} contractorName="Your company" sendAction={sendContractorBidMessageAction} markReadAction={markContractorMessagesReadAction} />
  </div></main>;
}
