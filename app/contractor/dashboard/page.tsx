import Link from "next/link";
import { BriefcaseBusiness, CheckCircle2, Clock3, FileClock, Home, LogOut, ShieldAlert, XCircle } from "lucide-react";
import ContractorRegistrationForm from "@/components/ContractorRegistrationForm";
import UCHLogo from "@/components/UCHLogo";
import { logoutContractorAction } from "@/app/contractor/actions";
import { query } from "@/lib/cms/db";
import { requireContractor } from "@/lib/contractors/auth";
import type { ContractorAuditEvent, ContractorDocument, ContractorProfile } from "@/lib/contractors/types";
import { formatPortalDate } from "@/lib/procurement";
import WelcomeBanner from "@/components/WelcomeBanner";

const statusView = {
  draft: { label: "Draft", description: "Complete your company profile and upload the CAC document.", icon: FileClock, color: "text-gray-700 bg-gray-100" },
  pending_review: { label: "Pending review", description: "Your registration is locked and awaiting procurement review.", icon: Clock3, color: "text-blue-800 bg-blue-100" },
  approved: { label: "Verified", description: "Your company is approved to participate in eligible procurement opportunities.", icon: CheckCircle2, color: "text-green-800 bg-green-100" },
  correction_required: { label: "Correction required", description: "Review the administrator's feedback, update the registration, and resubmit.", icon: ShieldAlert, color: "text-amber-900 bg-amber-100" },
  declined: { label: "Declined", description: "The registration did not meet the verification requirements.", icon: XCircle, color: "text-red-800 bg-red-100" },
} as const;

const bidStatusView: Record<string, { label: string; description: string; color: string; icon: typeof Clock3 }> = {
  document_draft: { label: "Documents in progress", description: "Upload the required supporting documents", color: "border-slate-200 bg-slate-100 text-slate-700", icon: FileClock },
  documents_submitted: { label: "Documents in review", description: "Your supporting documents are awaiting Procurement review", color: "border-blue-200 bg-blue-100 text-blue-800", icon: Clock3 },
  documents_approved: { label: "Prepare technical proposal", description: "Documents approved—submit the Technical Proposal for evaluation", color: "border-emerald-200 bg-emerald-100 text-emerald-800", icon: CheckCircle2 },
  documents_declined: { label: "Final resubmission available", description: "Review the feedback and resubmit the complete document package one final time", color: "border-amber-200 bg-amber-100 text-amber-900", icon: ShieldAlert },
  documents_barred: { label: "Application barred", description: "The final document resubmission was declined; reapplication to this tender is closed", color: "border-red-200 bg-red-100 text-red-800", icon: XCircle },
  technical_draft: { label: "Technical preparation", description: "Complete and submit the Technical Proposal", color: "border-indigo-200 bg-indigo-100 text-indigo-800", icon: FileClock },
  technical_submitted: { label: "Technical evaluation", description: "Technical Proposal locked for Procurement review", color: "border-blue-200 bg-blue-100 text-blue-800", icon: Clock3 },
  technical_approved: { label: "Technical approved", description: "Upload the Financial Proposal for final evaluation", color: "border-emerald-200 bg-emerald-100 text-emerald-800", icon: CheckCircle2 },
  technical_declined: { label: "Technical revision required", description: "Review feedback, revise and resubmit the Technical Proposal", color: "border-amber-200 bg-amber-100 text-amber-900", icon: ShieldAlert },
  financial_draft: { label: "Financial preparation", description: "Complete the final Financial Proposal", color: "border-indigo-200 bg-indigo-100 text-indigo-800", icon: FileClock },
  financial_submitted: { label: "Final financial evaluation", description: "Financial Proposal locked pending the award decision", color: "border-blue-200 bg-blue-100 text-blue-800", icon: Clock3 },
  financial_declined: { label: "Financial proposal declined", description: "Open the submission to view Procurement feedback", color: "border-red-200 bg-red-100 text-red-800", icon: XCircle },
  awarded: { label: "Contract awarded", description: "Congratulations—your final Financial Proposal was approved", color: "border-amber-300 bg-amber-100 text-amber-950", icon: CheckCircle2 },
};

export default async function ContractorDashboardPage({ searchParams }: { searchParams: Promise<{ saved?: string; submitted?: string; notice?: string; welcome?: string }> }) {
  const account = await requireContractor();
  const queryParams = await searchParams;
  const [profileResult, documentResult, eventsResult, tendersResult, bidsResult] = await Promise.all([
    query<ContractorProfile>("SELECT * FROM contractor_profiles WHERE user_id = $1 LIMIT 1", [account.id]),
    query<ContractorDocument>(
      `SELECT id, user_id, document_type, storage_path, original_name, mime_type, size_bytes, sha256, uploaded_at
       FROM contractor_documents WHERE user_id = $1 AND document_type = 'cac_certificate' LIMIT 1`,
      [account.id],
    ),
    query<ContractorAuditEvent>(
      `SELECT id, event_type, actor_type, detail, created_at
       FROM contractor_audit_events WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [account.id],
    ),
    query<{ id: string; reference_no: string; title: string; category: string; deadline: string }>(
      `SELECT id, reference_no, title, category, deadline FROM tenders
       WHERE status = 'open' AND published_at IS NOT NULL AND opens_at <= now() AND deadline > now()
       ORDER BY deadline ASC LIMIT 6`,
    ),
    query<{ id: string; status: string; receipt_no: string | null; title: string; reference_no: string; deadline: string; unread_messages: number }>(
      `SELECT b.id, b.status, COALESCE(b.receipt_no, b.document_receipt_no) AS receipt_no, t.title, t.reference_no, t.deadline,
        (SELECT count(*)::int FROM bid_messages m WHERE m.bid_id = b.id AND m.sender_type = 'administrator' AND m.read_by_contractor_at IS NULL) AS unread_messages
       FROM bids b JOIN tenders t ON t.id = b.tender_id
       WHERE b.contractor_id = $1 ORDER BY b.updated_at DESC`, [account.id],
    ),
  ]);
  const profile = profileResult.rows[0] ?? null;
  const document = documentResult.rows[0] ?? null;
  const events = eventsResult.rows;
  const openTenders = tendersResult.rows;
  const bids = bidsResult.rows;
  const unreadBidMessages = bids.reduce((total, bid) => total + bid.unread_messages, 0);

  const status = profile?.status ?? "draft";
  const view = statusView[status];
  const StatusIcon = view.icon;

  return (
    <main className="portal-shell min-h-screen">
      <header className="portal-topbar text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3"><UCHLogo href="/contractor/dashboard" className="h-11" /><span className="hidden text-[10px] uppercase tracking-[0.2em] text-white/60 sm:inline">Contractor portal</span></div>
          <div className="flex items-center gap-3"><Link href="/" className="home-link-dark"><Home size={15} aria-hidden="true" /> Home</Link><form action={logoutContractorAction}><button className="flex items-center gap-2 text-sm text-white/75 hover:text-white"><LogOut size={16} /> Sign out</button></form></div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
        {queryParams.welcome === "1" && <WelcomeBanner name={profile?.company_name || account.email.split("@")[0]} message="Your contractor workspace is ready. Track verification, opportunities, bids, and procurement updates here." />}
        {queryParams.saved && <div role="status" className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">Registration draft and CAC document saved securely. You can now submit it for verification.</div>}
        {queryParams.submitted && <div role="status" className="mb-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm font-medium text-blue-900">Registration submitted successfully. The procurement team can now review it.</div>}
        {queryParams.notice === "verification-required" && <div role="alert" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900">Your company must be verified before you can start a bid.</div>}
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-sm text-gray-500">Signed in as {account.email}</p><h1 className="mt-1 font-display text-3xl font-bold text-gray-900">Company verification</h1></div>
          <div className={`inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-sm font-semibold ${view.color}`}><StatusIcon size={17} /> {view.label}</div>
        </div>
        <div className="glass-card mb-7 p-5"><p className="text-sm leading-6 text-gray-700">{view.description}</p></div>

        {profile?.status === "approved" && <section className="mb-7 grid gap-7 lg:grid-cols-2">
          <div className="glass-card p-6">
            <div className="flex items-center gap-3"><BriefcaseBusiness className="text-uch-green" /><div><h2 className="text-lg font-bold text-slate-950">Open opportunities</h2><p className="text-sm text-slate-600">Tenders currently accepting submissions</p></div></div>
            <div className="mt-5 space-y-3">{openTenders.length ? openTenders.map((tender) => <Link key={tender.id} href={`/tenders/${tender.id}`} className="block rounded-xl border border-slate-200 bg-white/75 p-4 hover:border-uch-green/40"><p className="text-xs font-bold uppercase tracking-wider text-uch-green">{tender.reference_no} · {tender.category}</p><p className="mt-1 font-semibold text-slate-950">{tender.title}</p><p className="mt-2 text-xs text-slate-500">Deadline {formatPortalDate(tender.deadline)}</p></Link>) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No open opportunities right now.</p>}</div>
            <Link href="/tenders" className="btn-secondary mt-5">Browse all opportunities</Link>
          </div>
          <div className="glass-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-950">My procurement submissions</h2><p className="mt-1 text-sm text-slate-600">Track documents, technical evaluation, financial evaluation, and awards.</p></div><div className="flex flex-wrap gap-2">{unreadBidMessages > 0 && <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">{unreadBidMessages} new {unreadBidMessages === 1 ? "message" : "messages"}</span>}{bids.some((bid) => bid.status === "awarded") && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">{bids.filter((bid) => bid.status === "awarded").length} awarded</span>}</div></div>
            <div className="mt-5 space-y-3">{bids.length ? bids.map((bid) => {
              const decision = bidStatusView[bid.status] || bidStatusView.document_draft;
              const DecisionIcon = decision.icon;
              return <Link key={bid.id} href={`/contractor/bids/${bid.id}`} className="block rounded-xl border border-slate-200 bg-white/75 p-4 transition hover:-translate-y-0.5 hover:border-uch-green/40 hover:shadow-sm">
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-uch-green">{bid.reference_no}</p><p className="mt-1 font-semibold text-slate-950">{bid.title}</p><p className="mt-1 text-xs text-slate-500">{bid.receipt_no || "Not submitted"}</p></div><div className="flex shrink-0 flex-col items-end gap-2"><span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${decision.color}`}><DecisionIcon size={14} /> {decision.label}</span>{bid.unread_messages > 0 && <span className="rounded-full bg-blue-600 px-2.5 py-1 text-[10px] font-bold text-white">{bid.unread_messages} new</span>}</div></div>
                <p className="mt-3 text-xs font-medium leading-5 text-slate-600">{decision.description}</p>
              </Link>;
            }) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">You have not started a bid yet.</p>}</div>
          </div>
        </section>}

        {profile?.status !== "approved" && <ContractorRegistrationForm profile={profile} document={document} accountEmail={account.email} />}

        {profile && events && events.length > 0 && (
          <section className="card mt-7 p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-gray-900">Registration history</h2>
            <div className="mt-5 divide-y divide-gray-100">
              {events.map((event) => (
                <div key={event.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex justify-between gap-4"><p className="text-sm font-semibold text-gray-800">{eventLabel(event.event_type)}</p><time className="shrink-0 text-xs text-gray-400">{new Date(event.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}</time></div>
                  {event.detail && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">{event.detail}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function eventLabel(type: string) {
  return ({ registration_submitted: "Registration submitted", registration_approved: "Registration approved", correction_requested: "Corrections requested", registration_declined: "Registration declined" } as Record<string, string>)[type] || "Registration updated";
}
