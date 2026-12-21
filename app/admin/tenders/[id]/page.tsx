import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { BidStatusBadge, TenderStatusBadge } from "@/components/AdminStatusBadge";
import TenderStatusControl from "@/components/TenderStatusControl";
import { requireAdmin } from "@/lib/cms/auth";
import { formatPortalDate, getTender } from "@/lib/procurement";
import { addTenderAddendumAction, publishTenderAction } from "@/app/admin/tenders/actions";
import { query } from "@/lib/cms/db";

export default async function AdminTenderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const [{ tender, requirements, addenda }, bidResult] = await Promise.all([
    getTender(id, true),
    query<{ id: string; status: string; receipt_no: string | null; submitted_at: string | null; company_name: string; document_count: string; requirement_count: string }>(
      `SELECT b.id, b.status, COALESCE(b.receipt_no, b.document_receipt_no) AS receipt_no,
        COALESCE(b.submitted_at, b.documents_submitted_at) AS submitted_at, p.company_name,
        count(d.id)::text AS document_count,
        (SELECT count(*)::text FROM tender_requirements WHERE tender_id = b.tender_id AND required) AS requirement_count
       FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id
       LEFT JOIN bid_documents d ON d.bid_id = b.id
       WHERE b.tender_id = $1 GROUP BY b.id, p.company_name ORDER BY COALESCE(b.submitted_at, b.documents_submitted_at) DESC NULLS LAST`, [id]),
  ]);
  if (!tender) notFound();
  return <AdminShell username={admin.username}>
    <div className="mb-3 flex justify-end"><Link href={`/admin/tenders/${tender.id}/edit`} className="btn-secondary">Edit opportunity details</Link></div>
    <div className="mb-8"><Link href="/admin/tenders" className="text-sm font-semibold text-uch-green hover:underline">Back to opportunities</Link><div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div><div className="flex flex-wrap gap-2"><TenderStatusBadge status={tender.status} /><span className="status-pill bg-slate-100 text-slate-700">{tender.reference_no}</span></div><h1 className="mt-3 max-w-4xl font-display text-3xl font-bold text-slate-950">{tender.title}</h1><p className="mt-2 text-sm text-slate-600">Deadline: {formatPortalDate(tender.deadline)}</p></div><div className="flex flex-wrap gap-2">{tender.status === "draft" ? <form action={publishTenderAction}><input type="hidden" name="tender_id" value={tender.id} /><button className="btn-primary">Publish opportunity</button></form> : <TenderStatusControl tenderId={tender.id} initialStatus={tender.status as "open" | "closed" | "awarded" | "cancelled"} />}</div></div></div>
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]"><section className="glass-card p-6 sm:p-8"><h2 className="text-lg font-bold text-slate-950">Submission checklist</h2><div className="mt-5 space-y-3">{requirements.map((requirement, index) => <div key={requirement.id} className="rounded-xl border border-slate-200 bg-white/75 p-4"><p className="font-semibold text-slate-900">{index + 1}. {requirement.title}</p>{requirement.description && <p className="mt-1 text-sm text-slate-600">{requirement.description}</p>}</div>)}</div></section><aside className="glass-card h-fit p-6"><h2 className="font-bold text-slate-950">Opportunity summary</h2><dl className="mt-4 space-y-4 text-sm"><div><dt className="text-slate-500">Category</dt><dd className="mt-1 font-medium text-slate-900">{tender.category}</dd></div><div><dt className="text-slate-500">Department</dt><dd className="mt-1 font-medium text-slate-900">{tender.department}</dd></div><div><dt className="text-slate-500">Bids started</dt><dd className="mt-1 text-2xl font-bold text-uch-green">{bidResult.rows.length}</dd></div></dl></aside></div>
    <section className="mt-8 grid gap-7 lg:grid-cols-2"><div><h2 className="font-display text-2xl font-bold text-slate-950">Published addenda</h2><div className="glass-card mt-4 p-6">{addenda.length ? <div className="space-y-4">{addenda.map((item) => <article key={item.id} className="rounded-xl border border-slate-200 bg-white/75 p-4"><h3 className="font-bold text-slate-950">{item.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.body}</p><p className="mt-2 text-xs text-slate-500">{formatPortalDate(item.published_at)}</p></article>)}</div> : <p className="text-sm text-slate-500">No addendum has been published.</p>}</div></div><form action={addTenderAddendumAction} className="glass-card h-fit p-6"><input type="hidden" name="tender_id" value={tender.id} /><h2 className="font-display text-2xl font-bold text-slate-950">Publish addendum</h2><p className="mt-1 text-sm text-slate-600">Clarify or amend the tender for every contractor.</p><label className="form-label mt-5" htmlFor="addendum_title">Title</label><input id="addendum_title" name="addendum_title" required className="form-input" placeholder="Addendum 1: Deadline clarification" /><label className="form-label mt-4" htmlFor="addendum_body">Details</label><textarea id="addendum_body" name="addendum_body" required rows={5} className="form-input" /><button className="btn-primary mt-4">Publish addendum</button></form></section>
    <section className="mt-8"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h2 className="font-display text-2xl font-bold text-slate-950">Contractor submissions</h2><Link href={`/admin/tenders/${tender.id}/export`} className="btn-secondary shrink-0"><Download size={17} /> Export submissions PDF</Link></div><div className="glass-card mt-4 overflow-hidden">{bidResult.rows.length === 0 ? <p className="p-8 text-sm text-slate-500">No contractor has started a bid for this opportunity.</p> : <div className="divide-y divide-slate-200">{bidResult.rows.map((bid) => <Link key={bid.id} href={`/admin/bids/${bid.id}`} className="flex flex-col gap-2 p-5 hover:bg-white/70 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold text-slate-950">{bid.company_name}</p><p className="mt-1 text-sm text-slate-600">{bid.document_count}/{bid.requirement_count} documents · {bid.receipt_no || "Draft not submitted"}</p></div><BidStatusBadge status={bid.status} /></Link>)}</div>}</div></section>
  </AdminShell>;
}
