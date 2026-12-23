import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock3, FileCheck2, FileUp, Home, LockKeyhole } from "lucide-react";
import { requireContractor } from "@/lib/contractors/auth";
import { query } from "@/lib/cms/db";
import { formatPortalDate } from "@/lib/procurement";
import { submitDocumentsAction, submitFinancialProposalAction, submitTechnicalProposalAction, uploadBidDocumentAction, uploadBidProposalAction } from "@/app/contractor/bids/actions";
import UCHLogo from "@/components/UCHLogo";
import SecureDocumentPreview from "@/components/SecureDocumentPreview";
import BidMessageCentre, { type BidMessage } from "@/components/BidMessageCentre";
import { markContractorMessagesReadAction, sendContractorBidMessageAction } from "@/app/messages/actions";

interface BidInfo {
  id: string; status: string; receipt_no: string | null; submitted_at: string | null; decision_reason: string | null;
  document_receipt_no: string | null; documents_submitted_at: string | null; documents_decision_reason: string | null;
  technical_receipt_no: string | null; technical_submitted_at: string | null; technical_decision_reason: string | null;
  financial_submitted_at: string | null; financial_decision_reason: string | null; awarded_at: string | null;
  tender_id: string; title: string; reference_no: string; deadline: string;
  document_decline_count: number;
}
interface RequirementRow { id: string; title: string; description: string; required: boolean; document_id: string | null; original_name: string | null; mime_type: string | null; }
interface ProposalRow { id: string; proposal_type: "technical" | "financial"; original_name: string; mime_type: string; size_bytes: number; }

const statusLabels: Record<string, string> = {
  document_draft: "Documents in progress", documents_submitted: "Documents under review",
  documents_approved: "Prepare your bid", documents_declined: "Document changes required",
  documents_barred: "Application barred",
  technical_draft: "Technical proposal in progress", technical_submitted: "Technical evaluation",
  technical_approved: "Technical proposal approved", technical_declined: "Technical revision required",
  financial_draft: "Financial proposal in progress", financial_submitted: "Final financial evaluation",
  financial_declined: "Financial proposal declined", awarded: "Contract awarded",
};

export default async function BidWorkspacePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ uploaded?: string; documents_submitted?: string; proposal?: string; technical_submitted?: string; financial_submitted?: string }>;
}) {
  const account = await requireContractor();
  const { id } = await params;
  const queryParams = await searchParams;
  const [bidResult, requirementResult, proposalResult, messagesResult] = await Promise.all([
    query<BidInfo>(`SELECT b.id, b.status, b.receipt_no, b.submitted_at, b.decision_reason,
      b.document_receipt_no, b.documents_submitted_at, b.documents_decision_reason, b.document_decline_count,
      b.technical_receipt_no, b.technical_submitted_at, b.technical_decision_reason,
      b.financial_submitted_at, b.financial_decision_reason, b.awarded_at,
      b.tender_id, t.title, t.reference_no, t.deadline FROM bids b JOIN tenders t ON t.id = b.tender_id
      WHERE b.id = $1 AND b.contractor_id = $2`, [id, account.id]),
    query<RequirementRow>(`SELECT r.id, r.title, r.description, r.required, d.id AS document_id, d.original_name, d.mime_type
      FROM tender_requirements r JOIN bids b ON b.tender_id = r.tender_id
      LEFT JOIN bid_documents d ON d.bid_id = b.id AND d.requirement_id = r.id
      WHERE b.id = $1 AND b.contractor_id = $2 ORDER BY r.sort_order`, [id, account.id]),
    query<ProposalRow>(`SELECT p.id, p.proposal_type, p.original_name, p.mime_type, p.size_bytes
      FROM bid_proposal_documents p JOIN bids b ON b.id = p.bid_id
      WHERE p.bid_id = $1 AND b.contractor_id = $2 ORDER BY p.proposal_type DESC`, [id, account.id]),
    query<BidMessage>(`SELECT m.id, m.sender_type, m.sender_id, m.body, m.created_at, m.read_by_contractor_at, m.read_by_admin_at
      FROM bid_messages m JOIN bids b ON b.id = m.bid_id
      WHERE m.bid_id = $1 AND b.contractor_id = $2 ORDER BY m.created_at, m.id`, [id, account.id]),
  ]);
  const bid = bidResult.rows[0];
  if (!bid) notFound();

  const beforeDeadline = new Date(bid.deadline) > new Date();
  const documentsEditable = ["document_draft", "documents_declined"].includes(bid.status) && beforeDeadline;
  const documentsComplete = requirementResult.rows.filter((item) => item.required).every((item) => item.document_id);
  const technical = proposalResult.rows.find((item) => item.proposal_type === "technical");
  const financial = proposalResult.rows.find((item) => item.proposal_type === "financial");
  const technicalEditable = ["documents_approved", "technical_draft", "technical_declined"].includes(bid.status) && beforeDeadline;
  const financialEditable = ["technical_approved", "financial_draft", "financial_declined"].includes(bid.status) && beforeDeadline;
  const showTechnicalStage = ["documents_approved", "technical_draft", "technical_submitted", "technical_approved", "technical_declined", "financial_draft", "financial_submitted", "financial_declined", "awarded"].includes(bid.status);
  const showFinancialStage = ["technical_approved", "financial_draft", "financial_submitted", "financial_declined", "awarded"].includes(bid.status);

  return <main className="portal-shell min-h-screen">
    <header className="portal-topbar"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6"><UCHLogo href="/contractor/dashboard" className="h-11" /><div className="flex items-center gap-3"><Link href="/" className="home-link-dark"><Home size={15} /> Home</Link><Link href="/contractor/dashboard" className="text-sm font-semibold text-white/80 hover:text-white">Dashboard</Link></div></div></header>
    <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
      <Link href="/contractor/dashboard" className="text-sm font-semibold text-uch-green hover:underline">Back to dashboard</Link>
      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div><p className="eyebrow">Procurement workspace · {bid.reference_no}</p><h1 className="mt-2 max-w-4xl font-display text-3xl font-bold text-slate-950">{bid.title}</h1><p className="mt-2 text-sm text-slate-600">Deadline: {formatPortalDate(bid.deadline)}</p></div><span className="status-pill">{statusLabels[bid.status] || bid.status.replaceAll("_", " ")}</span></div>

      {queryParams.uploaded && <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">Supporting document saved securely.</div>}
      {queryParams.documents_submitted && <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-5 text-blue-950"><p className="font-bold">Supporting documents submitted for review</p><p className="mt-1 text-sm">Document receipt: {bid.document_receipt_no}. This is not your final bid submission.</p></div>}
      {queryParams.proposal && <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">{queryParams.proposal === "technical" ? "Technical" : "Financial"} Proposal saved securely.</div>}
      {queryParams.technical_submitted && <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-5 text-blue-950"><div className="flex gap-3"><CheckCircle2 className="shrink-0" /><div><p className="font-bold">Technical proposal submitted for evaluation</p><p className="mt-1 text-sm">Technical receipt: {bid.technical_receipt_no}. Financial submission remains locked until Procurement approves this stage.</p></div></div></div>}
      {queryParams.financial_submitted && <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950"><div className="flex gap-3"><CheckCircle2 className="shrink-0" /><div><p className="font-bold">Final financial proposal submitted</p><p className="mt-1 text-sm">Final receipt: {bid.receipt_no}. The financial proposal is locked pending the award decision.</p></div></div></div>}
      {bid.status === "documents_declined" && bid.documents_decision_reason && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-950"><p className="font-bold">One final document resubmission available</p><p className="mt-2 text-sm leading-6">Review the feedback and replace the relevant documents. This is your final permitted resubmission; another decline will permanently close this application.</p><p className="mt-3 whitespace-pre-wrap text-sm leading-6"><strong>Procurement feedback:</strong> {bid.documents_decision_reason}</p></div>}
      {bid.status === "documents_barred" && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-red-950"><p className="font-bold">Reapplication barred</p><p className="mt-2 text-sm leading-6">Your final supporting-document resubmission was declined. You can no longer reapply to this procurement opportunity.</p>{bid.documents_decision_reason && <p className="mt-3 whitespace-pre-wrap text-sm leading-6"><strong>Procurement feedback:</strong> {bid.documents_decision_reason}</p>}</div>}
      {bid.status === "technical_declined" && bid.technical_decision_reason && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-950"><p className="font-bold">Technical evaluation requires revision</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{bid.technical_decision_reason}</p></div>}
      {bid.status === "financial_declined" && bid.financial_decision_reason && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-red-900"><p className="font-bold">Final financial decision: Declined</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{bid.financial_decision_reason}</p></div>}
      {bid.status === "awarded" && <div className="mt-6 rounded-xl border-2 border-amber-300 bg-amber-50 p-5 text-amber-950"><div className="flex gap-3"><CheckCircle2 className="shrink-0 text-amber-700" /><div><p className="font-bold">Contract awarded</p><p className="mt-1 text-sm">Your final financial proposal was approved{bid.awarded_at ? ` on ${formatPortalDate(bid.awarded_at)}` : ""}. Continue to use the secure chat for award communication.</p></div></div></div>}

      <section className="glass-card mt-8 p-6 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow">Stage 1</p><h2 className="mt-1 text-xl font-bold text-slate-950">Supporting documents</h2><p className="mt-1 text-sm text-slate-600">Upload one valid PDF, JPEG, or PNG for every required item. Maximum 5 MB each.</p></div><p className="text-sm font-bold text-uch-green">{requirementResult.rows.filter((item) => item.document_id).length}/{requirementResult.rows.length} uploaded</p></div>
        <div className="mt-6 space-y-4">{requirementResult.rows.map((item, index) => <article key={item.id} className="rounded-2xl border border-slate-200 bg-white/80 p-5"><div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-uch-green text-sm font-bold text-white">{index + 1}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-950">{item.title}</h3>{item.document_id && <span className="status-pill bg-emerald-100 text-emerald-800">uploaded</span>}</div>{item.description && <p className="mt-1 text-sm text-slate-600">{item.description}</p>}{item.document_id && item.mime_type && item.original_name && <SecureDocumentPreview src={`/contractor/bids/${bid.id}/documents/${item.document_id}`} mimeType={item.mime_type} fileName={item.original_name} />}{documentsEditable && <form action={uploadBidDocumentAction} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"><input type="hidden" name="bid_id" value={bid.id} /><input type="hidden" name="requirement_id" value={item.id} /><div className="flex-1"><label className="form-label" htmlFor={`document-${item.id}`}>{item.document_id ? "Replace document" : "Choose document"}</label><input id={`document-${item.id}`} name="document" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required className="form-input file:mr-3 file:rounded-md file:border-0 file:bg-uch-green-light file:px-3 file:py-1.5 file:font-semibold file:text-uch-green" /></div><button className="btn-secondary shrink-0" type="submit"><FileUp size={16} /> Upload</button></form>}</div></div></article>)}</div>
        {documentsEditable && <form action={submitDocumentsAction} className="mt-7 flex flex-col gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between"><input type="hidden" name="bid_id" value={bid.id} /><div><p className="flex items-center gap-2 text-sm font-semibold text-slate-800">{documentsComplete ? <CheckCircle2 size={18} className="text-emerald-700" /> : <Clock3 size={18} className="text-amber-700" />}{documentsComplete ? "All required supporting documents are ready." : "Complete every required upload before submission."}</p><p className="mt-1 text-xs text-slate-500">This submits documents for verification only. It does not submit your final bid.</p></div><button disabled={!documentsComplete} className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-45" type="submit">Submit documents for review</button></form>}
        {!documentsEditable && <div className="mt-7 flex items-center gap-3 rounded-xl bg-slate-100 p-4 text-sm text-slate-700"><LockKeyhole size={18} /> {bid.status === "documents_submitted" ? "Supporting documents are locked while Procurement reviews them." : bid.status === "documents_barred" ? "The final resubmission was declined. Document replacement and reapplication are permanently locked for this tender." : "The supporting-document stage is complete and locked."}</div>}
      </section>

      {showTechnicalStage && <section className="glass-card mt-8 p-6 sm:p-8">
        <div><p className="eyebrow">Stage 2</p><h2 className="mt-1 text-2xl font-bold text-slate-950">Technical evaluation</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Upload and submit the Technical Proposal as a separate evaluation unit. Financial submission remains locked until Procurement approves this stage.</p></div>
        <article className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-3"><FileCheck2 className="text-uch-green" /><h3 className="text-lg font-bold text-slate-950">Technical Proposal</h3></div>{technical ? <><p className="mt-3 text-xs text-slate-500">{(technical.size_bytes / 1024 / 1024).toFixed(2)} MB · Secure PDF</p><SecureDocumentPreview src={`/contractor/bids/${bid.id}/proposals/${technical.id}`} mimeType={technical.mime_type} fileName={technical.original_name} /></> : <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">No Technical Proposal uploaded.</p>}{technicalEditable && <form action={uploadBidProposalAction} className="mt-5"><input type="hidden" name="bid_id" value={bid.id} /><input type="hidden" name="proposal_type" value="technical" /><label className="form-label" htmlFor="technical-proposal">{technical ? "Replace Technical Proposal" : "Choose Technical Proposal"}</label><input id="technical-proposal" name="proposal" type="file" accept=".pdf,application/pdf" required className="form-input file:mr-3 file:rounded-md file:border-0 file:bg-uch-green-light file:px-3 file:py-1.5 file:font-semibold file:text-uch-green" /><button className="btn-secondary mt-3" type="submit"><FileUp size={16} /> {technical ? "Replace PDF" : "Upload PDF"}</button></form>}</article>
        {technicalEditable && <form action={submitTechnicalProposalAction} className="mt-7 rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:p-6"><input type="hidden" name="bid_id" value={bid.id} /><label className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-200 bg-white p-4 text-sm leading-6 text-slate-800"><input type="checkbox" name="confirm_technical_submission" value="technical" required className="mt-1 h-4 w-4 shrink-0 accent-uch-green" /><span>I confirm that the Technical Proposal is complete and ready for a separate technical evaluation.</span></label><button disabled={!technical} className="btn-primary mt-5 justify-center disabled:cursor-not-allowed disabled:opacity-45" type="submit">Submit Technical Proposal</button></form>}
        {bid.status === "technical_submitted" && <div className="mt-7 flex items-center gap-3 rounded-xl bg-blue-50 p-4 text-sm text-blue-900"><LockKeyhole size={18} /> Technical Proposal locked while Procurement evaluates it.</div>}
        {["technical_approved", "financial_draft", "financial_submitted", "financial_declined", "awarded"].includes(bid.status) && <div className="mt-7 flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 size={18} /> Technical evaluation approved.</div>}
      </section>}

      {showFinancialStage && <section className="glass-card mt-8 p-6 sm:p-8">
        <div><p className="eyebrow">Stage 3 · Final</p><h2 className="mt-1 text-2xl font-bold text-slate-950">Financial evaluation and award</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Upload the Financial Proposal only after technical approval. This is the final submission used for the award decision.</p></div>
        <article className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-3"><FileCheck2 className="text-uch-green" /><h3 className="text-lg font-bold text-slate-950">Financial Proposal</h3></div>{financial ? <><p className="mt-3 text-xs text-slate-500">{(financial.size_bytes / 1024 / 1024).toFixed(2)} MB · Secure PDF</p><SecureDocumentPreview src={`/contractor/bids/${bid.id}/proposals/${financial.id}`} mimeType={financial.mime_type} fileName={financial.original_name} /></> : <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">No Financial Proposal uploaded.</p>}{financialEditable && <form action={uploadBidProposalAction} className="mt-5"><input type="hidden" name="bid_id" value={bid.id} /><input type="hidden" name="proposal_type" value="financial" /><label className="form-label" htmlFor="financial-proposal">{financial ? "Replace Financial Proposal" : "Choose Financial Proposal"}</label><input id="financial-proposal" name="proposal" type="file" accept=".pdf,application/pdf" required className="form-input file:mr-3 file:rounded-md file:border-0 file:bg-uch-green-light file:px-3 file:py-1.5 file:font-semibold file:text-uch-green" /><button className="btn-secondary mt-3" type="submit"><FileUp size={16} /> {financial ? "Replace PDF" : "Upload PDF"}</button></form>}</article>
        {financialEditable && <form action={submitFinancialProposalAction} className="mt-7 rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 sm:p-6"><input type="hidden" name="bid_id" value={bid.id} /><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 shrink-0 text-amber-700" /><div><h3 className="font-bold text-amber-950">Final submission — cannot be reversed during evaluation</h3><p className="mt-1 text-sm leading-6 text-amber-900">This submits the Financial Proposal for the final award decision.</p></div></div><label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-white p-4 text-sm leading-6 text-slate-800"><input type="checkbox" name="confirm_financial_submission" value="financial" required className="mt-1 h-4 w-4 shrink-0 accent-uch-green" /><span>I confirm that I have reviewed the Financial Proposal and authorize its final submission.</span></label><button disabled={!financial} className="btn-primary mt-5 justify-center disabled:cursor-not-allowed disabled:opacity-45" type="submit">Submit Final Financial Proposal</button></form>}
        {bid.status === "financial_submitted" && <div className="mt-7 flex items-center gap-3 rounded-xl bg-blue-50 p-4 text-sm text-blue-900"><LockKeyhole size={18} /> Financial Proposal locked pending the final award decision.</div>}
      </section>}

      <BidMessageCentre bidId={bid.id} role="contractor" messages={messagesResult.rows} contractorName="Your company" sendAction={sendContractorBidMessageAction} markReadAction={markContractorMessagesReadAction} />
    </div>
  </main>;
}
