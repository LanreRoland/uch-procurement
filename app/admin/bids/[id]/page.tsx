import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock3, FileCheck2, ShieldCheck, XCircle } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { BidStatusBadge } from "@/components/AdminStatusBadge";
import { requireAdmin } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";
import { formatPortalDate } from "@/lib/procurement";
import { approveDocumentsAction, approveTechnicalEvaluationAction, awardFinancialEvaluationAction, declineDocumentsAction, declineFinancialEvaluationAction, declineTechnicalEvaluationAction } from "@/app/admin/bids/actions";
import SecureDocumentPreview from "@/components/SecureDocumentPreview";
import BidMessageCentre, { type BidMessage } from "@/components/BidMessageCentre";
import { markAdminMessagesReadAction, sendAdminBidMessageAction } from "@/app/messages/actions";

interface BidView {
  id: string; tender_id: string; status: string; receipt_no: string | null; submitted_at: string | null;
  document_receipt_no: string | null; documents_submitted_at: string | null; documents_decision_reason: string | null;
  technical_receipt_no: string | null; technical_submitted_at: string | null; technical_decision_reason: string | null;
  financial_submitted_at: string | null; financial_decision_reason: string | null; awarded_at: string | null;
  company_name: string; cac_number: string; tender_title: string; reference_no: string; decision_reason: string | null;
  required_count: number; uploaded_count: number; document_decline_count: number;
}
interface DocumentView { id: string; original_name: string; mime_type: string; size_bytes: number; requirement_title: string; requirement_description: string; }
interface ProposalView { id: string; proposal_type: "technical" | "financial"; original_name: string; mime_type: string; size_bytes: number; }

export default async function AdminBidReviewPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ documents_approved?: string; documents_declined?: string; documents_barred?: string; technical_approved?: string; technical_declined?: string; awarded?: string; financial_declined?: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const queryParams = await searchParams;
  const [bidResult, documentResult, proposalResult, messagesResult] = await Promise.all([
    query<BidView>(`SELECT b.id, b.tender_id, b.status, b.receipt_no, b.submitted_at, b.decision_reason,
      b.document_receipt_no, b.documents_submitted_at, b.documents_decision_reason, b.document_decline_count,
      b.technical_receipt_no, b.technical_submitted_at, b.technical_decision_reason,
      b.financial_submitted_at, b.financial_decision_reason, b.awarded_at,
      p.company_name, p.cac_number, t.title AS tender_title, t.reference_no,
      (SELECT count(*)::int FROM tender_requirements r WHERE r.tender_id = b.tender_id AND r.required) AS required_count,
      (SELECT count(*)::int FROM bid_documents d JOIN tender_requirements r ON r.id = d.requirement_id WHERE d.bid_id = b.id AND r.required) AS uploaded_count
      FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id
      JOIN tenders t ON t.id = b.tender_id WHERE b.id = $1`, [id]),
    query<DocumentView>(`SELECT d.id, d.original_name, d.mime_type, d.size_bytes,
      r.title AS requirement_title, r.description AS requirement_description
      FROM bid_documents d JOIN tender_requirements r ON r.id = d.requirement_id
      WHERE d.bid_id = $1 ORDER BY r.sort_order`, [id]),
    query<ProposalView>(`SELECT id, proposal_type, original_name, mime_type, size_bytes
      FROM bid_proposal_documents WHERE bid_id = $1 ORDER BY proposal_type DESC`, [id]),
    query<BidMessage>(`SELECT id, sender_type, sender_id, body, created_at, read_by_contractor_at, read_by_admin_at FROM bid_messages WHERE bid_id = $1 ORDER BY created_at, id`, [id]),
  ]);
  const bid = bidResult.rows[0];
  if (!bid) notFound();
  const documentsComplete = bid.required_count > 0 && bid.uploaded_count === bid.required_count;
  const reviewDocuments = bid.status === "documents_submitted";
  const reviewTechnical = bid.status === "technical_submitted";
  const reviewFinancial = bid.status === "financial_submitted";
  const technical = proposalResult.rows.find((proposal) => proposal.proposal_type === "technical");
  const financial = proposalResult.rows.find((proposal) => proposal.proposal_type === "financial");

  return <AdminShell username={admin.username}>
    <Link href={`/admin/tenders/${bid.tender_id}`} className="text-sm font-semibold text-uch-green hover:underline">Back to tender</Link>
    <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between"><div><p className="eyebrow">Procurement review · {bid.reference_no}</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">{bid.company_name}</h1><p className="mt-2 text-sm text-slate-600">CAC {bid.cac_number}</p><p className="mt-1 text-sm font-medium text-slate-800">{bid.tender_title}</p></div><BidStatusBadge status={bid.status} /></div>

    {queryParams.documents_approved && <Notice tone="green" text="The complete supporting-document package was approved. The contractor can now prepare the final bid." />}
    {queryParams.documents_declined && <Notice tone="red" text="The supporting-document package was declined. The contractor was notified that one final resubmission is available." />}
    {queryParams.documents_barred && <Notice tone="red" text="The final document resubmission was declined. The contractor is now barred from reapplying to this tender." />}
    {queryParams.technical_approved && <Notice tone="green" text="Technical evaluation approved. The contractor can now submit the Financial Proposal." />}
    {queryParams.technical_declined && <Notice tone="red" text="Technical evaluation declined. The contractor can revise and resubmit the Technical Proposal." />}
    {queryParams.awarded && <Notice tone="green" text="Financial evaluation approved. The contractor and opportunity are now marked as awarded." />}
    {queryParams.financial_declined && <Notice tone="red" text="Final financial evaluation declined and the contractor was notified." />}

    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="eyebrow">Stage 1</p><h2 className="mt-1 text-xl font-bold text-slate-950">Supporting-document package</h2><p className="mt-1 text-sm text-slate-600">{bid.document_receipt_no ? `Receipt ${bid.document_receipt_no}` : "No document receipt yet"}{bid.documents_submitted_at ? ` · Submitted ${formatPortalDate(bid.documents_submitted_at)}` : ""}</p></div><p className="text-sm font-bold text-uch-green">{bid.uploaded_count}/{bid.required_count} required uploaded</p></div>
      {bid.documents_decision_reason && ["documents_declined", "documents_barred"].includes(bid.status) && <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"><p className="font-bold">{bid.status === "documents_barred" ? "Final document-decline reason" : "Document-decline reason"}</p><p className="mt-2 whitespace-pre-wrap leading-6">{bid.documents_decision_reason}</p></div>}
      <div className="mt-6 space-y-5">{documentResult.rows.map((document, index) => <article key={document.id} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5"><p className="text-xs font-bold uppercase tracking-wider text-uch-green">Requirement {index + 1}</p><h3 className="mt-1 text-lg font-bold text-slate-950">{document.requirement_title}</h3>{document.requirement_description && <p className="mt-1 text-sm text-slate-600">{document.requirement_description}</p>}<p className="mt-4 text-xs text-slate-500">{document.mime_type} · {(document.size_bytes / 1024).toFixed(1)} KB · Private document</p><SecureDocumentPreview src={`/admin/bids/${bid.id}/documents/${document.id}`} mimeType={document.mime_type} fileName={document.original_name} /></article>)}</div>
    </section>

    {reviewDocuments && <section className="mt-6 grid gap-5 xl:grid-cols-2">
      {documentsComplete && <form action={approveDocumentsAction} className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-6"><input type="hidden" name="bid_id" value={bid.id} /><DecisionHeading icon="approve" title="Approve supporting documents" text="Approve the complete package. This unlocks bid preparation but does not accept a final bid." /><label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-200 bg-white p-4 text-sm leading-6 text-slate-700"><input type="checkbox" name="confirm_documents_approval" value="approved" required className="mt-1 h-4 w-4 accent-emerald-700" /><span>I have previewed the complete supporting-document package and approve it.</span></label><button className="btn-primary mt-5" type="submit"><CheckCircle2 size={17} /> Approve documents</button></form>}
      <form action={declineDocumentsAction} className="rounded-2xl border border-red-200 bg-red-50/80 p-6"><input type="hidden" name="bid_id" value={bid.id} /><DecisionHeading icon="decline" title={bid.document_decline_count === 0 ? "Decline supporting documents" : "Decline final resubmission"} text={bid.document_decline_count === 0 ? "Return the package for one final correction and resubmission." : "This second decline permanently bars the contractor from reapplying to this tender."} /><label className="form-label mt-5" htmlFor="documents-decline-reason">Reason</label><textarea id="documents-decline-reason" name="documents_decline_reason" required minLength={10} maxLength={2000} rows={4} className="form-input resize-none" placeholder="Explain what the contractor must correct…" /><label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-red-200 bg-white p-4 text-sm leading-6 text-slate-700"><input type="checkbox" name="confirm_documents_decline" value="declined" required className="mt-1 h-4 w-4 accent-red-700" /><span>{bid.document_decline_count === 0 ? "I confirm this decline allows one final document resubmission." : "I confirm this second decline permanently closes this contractor's application to the tender."}</span></label><button className="mt-5 inline-flex items-center gap-2 rounded-lg bg-red-700 px-5 py-3 text-sm font-bold text-white hover:bg-red-800" type="submit"><XCircle size={17} /> {bid.document_decline_count === 0 ? "Decline and allow final resubmission" : "Decline and bar reapplication"}</button></form>
    </section>}

    {["documents_approved", "technical_draft", "technical_declined"].includes(bid.status) && <div className="mt-6 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-blue-950"><Clock3 className="mt-0.5 shrink-0" /><div><p className="font-bold">Awaiting Technical Proposal</p><p className="mt-1 text-sm">Supporting documents are approved. The contractor must submit the Technical Proposal before financial access is unlocked.</p></div></div>}

    {technical && <section className="glass-card mt-8 p-6 sm:p-8"><div><p className="eyebrow">Stage 2</p><h2 className="mt-1 text-2xl font-bold text-slate-950">Technical evaluation</h2>{bid.technical_receipt_no && <p className="mt-2 text-sm text-slate-600">Technical receipt {bid.technical_receipt_no}{bid.technical_submitted_at ? ` · Submitted ${formatPortalDate(bid.technical_submitted_at)}` : ""}</p>}</div><article className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-3"><FileCheck2 className="text-uch-green" /><h3 className="text-lg font-bold">Technical Proposal</h3></div><p className="mt-3 text-xs text-slate-500">{(technical.size_bytes / 1024 / 1024).toFixed(2)} MB · Private PDF</p><SecureDocumentPreview src={`/admin/bids/${bid.id}/proposals/${technical.id}`} mimeType={technical.mime_type} fileName={technical.original_name} /></article></section>}

    {reviewTechnical && <section className="mt-6 grid gap-5 xl:grid-cols-2">
      <form action={approveTechnicalEvaluationAction} className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-6"><input type="hidden" name="bid_id" value={bid.id} /><DecisionHeading icon="approve" title="Approve technical evaluation" text="Approve the Technical Proposal as its own evaluation unit and unlock the final Financial Proposal stage." /><label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-200 bg-white p-4 text-sm leading-6 text-slate-700"><input type="checkbox" name="confirm_technical_approval" value="approved" required className="mt-1 h-4 w-4 accent-emerald-700" /><span>I have reviewed the Technical Proposal and approve the technical evaluation.</span></label><button className="btn-primary mt-5" type="submit"><CheckCircle2 size={17} /> Approve Technical Evaluation</button></form>
      <form action={declineTechnicalEvaluationAction} className="rounded-2xl border border-red-200 bg-red-50/80 p-6"><input type="hidden" name="bid_id" value={bid.id} /><DecisionHeading icon="decline" title="Decline technical evaluation" text="Return the Technical Proposal for correction before financial evaluation." /><label className="form-label mt-5" htmlFor="technical-decline-reason">Reason</label><textarea id="technical-decline-reason" name="technical_decline_reason" required minLength={10} maxLength={2000} rows={4} className="form-input resize-none" placeholder="Explain the technical corrections required…" /><label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-red-200 bg-white p-4 text-sm leading-6 text-slate-700"><input type="checkbox" name="confirm_technical_decline" value="declined" required className="mt-1 h-4 w-4 accent-red-700" /><span>I confirm the technical evaluation should be returned for revision.</span></label><button className="mt-5 inline-flex items-center gap-2 rounded-lg bg-red-700 px-5 py-3 text-sm font-bold text-white hover:bg-red-800" type="submit"><XCircle size={17} /> Decline Technical Evaluation</button></form>
    </section>}

    {["technical_approved", "financial_draft", "financial_declined"].includes(bid.status) && <div className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950"><CheckCircle2 className="mt-0.5 shrink-0" /><div><p className="font-bold">Technical evaluation approved</p><p className="mt-1 text-sm">The contractor can now prepare and submit the final Financial Proposal.</p></div></div>}

    {financial && <section className="glass-card mt-8 p-6 sm:p-8"><div><p className="eyebrow">Stage 3 · Final</p><h2 className="mt-1 text-2xl font-bold text-slate-950">Financial evaluation and award</h2>{bid.receipt_no && <p className="mt-2 text-sm text-slate-600">Final receipt {bid.receipt_no}{bid.financial_submitted_at ? ` · Submitted ${formatPortalDate(bid.financial_submitted_at)}` : ""}</p>}</div><article className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-3"><FileCheck2 className="text-uch-green" /><h3 className="text-lg font-bold">Financial Proposal</h3></div><p className="mt-3 text-xs text-slate-500">{(financial.size_bytes / 1024 / 1024).toFixed(2)} MB · Private PDF</p><SecureDocumentPreview src={`/admin/bids/${bid.id}/proposals/${financial.id}`} mimeType={financial.mime_type} fileName={financial.original_name} /></article></section>}

    {reviewFinancial && <section className="mt-6 grid gap-5 xl:grid-cols-2">
      <form action={awardFinancialEvaluationAction} className="rounded-2xl border border-amber-300 bg-amber-50 p-6"><input type="hidden" name="bid_id" value={bid.id} /><DecisionHeading icon="approve" title="Approve final and award" text="Approve the Financial Proposal and mark both this contractor and the opportunity as awarded." /><label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-white p-4 text-sm leading-6 text-slate-700"><input type="checkbox" name="confirm_financial_award" value="awarded" required className="mt-1 h-4 w-4 accent-amber-700" /><span>I have reviewed the final Financial Proposal and confirm this contract award.</span></label><button className="btn-primary mt-5" type="submit"><CheckCircle2 size={17} /> Approve Final and Award</button></form>
      <form action={declineFinancialEvaluationAction} className="rounded-2xl border border-red-200 bg-red-50/80 p-6"><input type="hidden" name="bid_id" value={bid.id} /><DecisionHeading icon="decline" title="Decline final financial evaluation" text="Record the final financial decision and provide the contractor with a clear reason." /><label className="form-label mt-5" htmlFor="financial-decline-reason">Reason</label><textarea id="financial-decline-reason" name="financial_decline_reason" required minLength={10} maxLength={2000} rows={4} className="form-input resize-none" placeholder="Explain why the Financial Proposal is declined…" /><label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-red-200 bg-white p-4 text-sm leading-6 text-slate-700"><input type="checkbox" name="confirm_financial_decline" value="declined" required className="mt-1 h-4 w-4 accent-red-700" /><span>I confirm this final financial decline decision.</span></label><button className="mt-5 inline-flex items-center gap-2 rounded-lg bg-red-700 px-5 py-3 text-sm font-bold text-white hover:bg-red-800" type="submit"><XCircle size={17} /> Decline Financial Evaluation</button></form>
    </section>}

    {bid.status === "technical_declined" && bid.technical_decision_reason && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950"><p className="font-bold">Technical evaluation feedback</p><p className="mt-2 whitespace-pre-wrap leading-6">{bid.technical_decision_reason}</p></div>}
    {bid.status === "financial_declined" && bid.financial_decision_reason && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"><p className="font-bold">Final financial decline reason</p><p className="mt-2 whitespace-pre-wrap leading-6">{bid.financial_decision_reason}</p></div>}
    {bid.status === "awarded" && <div className="mt-6 rounded-xl border-2 border-amber-300 bg-amber-50 p-5 text-amber-950"><p className="font-bold">Contract awarded to {bid.company_name}</p><p className="mt-2 text-sm">Awarded{bid.awarded_at ? ` ${formatPortalDate(bid.awarded_at)}` : ""}. The secure chat remains available to both parties.</p></div>}
    <BidMessageCentre bidId={bid.id} role="administrator" messages={messagesResult.rows} contractorName={bid.company_name} sendAction={sendAdminBidMessageAction} markReadAction={markAdminMessagesReadAction} />
  </AdminShell>;
}

function Notice({ tone, text }: { tone: "green" | "red"; text: string }) {
  return <div role="status" className={`mt-6 flex items-center gap-3 rounded-xl border p-4 text-sm font-semibold ${tone === "green" ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "border-red-200 bg-red-50 text-red-900"}`}>{tone === "green" ? <CheckCircle2 size={19} /> : <XCircle size={19} />}{text}</div>;
}

function DecisionHeading({ icon, title, text }: { icon: "approve" | "decline"; title: string; text: string }) {
  const approved = icon === "approve";
  return <div className="flex items-start gap-3"><span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white ${approved ? "bg-emerald-700" : "bg-red-700"}`}>{approved ? <ShieldCheck size={21} /> : <XCircle size={21} />}</span><div><h2 className={`font-display text-xl font-bold ${approved ? "text-emerald-950" : "text-red-950"}`}>{title}</h2><p className={`mt-1 text-sm leading-6 ${approved ? "text-emerald-900" : "text-red-900"}`}>{text}</p></div></div>;
}
