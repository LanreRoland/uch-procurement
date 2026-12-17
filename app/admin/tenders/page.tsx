import Link from "next/link";
import { Download, FilePlus2, FolderOpen } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { TenderStatusBadge } from "@/components/AdminStatusBadge";
import { requireAdmin } from "@/lib/cms/auth";
import { formatPortalDate, listAdminTenders } from "@/lib/procurement";

export default async function AdminTendersPage() {
  const admin = await requireAdmin();
  const tenders = await listAdminTenders();
  return <AdminShell username={admin.username}>
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow">Tender management</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">Procurement opportunities</h1><p className="mt-1 text-sm text-slate-600">Create, publish, and monitor tender submissions.</p></div><div className="flex flex-wrap gap-2"><Link href="/admin/bids/export" className="btn-secondary"><Download size={17} /> Export all bids PDF</Link><Link href="/admin/tenders/new" className="btn-primary"><FilePlus2 size={17} /> Create opportunity</Link></div></div>
    <div className="glass-card overflow-hidden">
      {tenders.length === 0 ? <div className="p-14 text-center"><FolderOpen className="mx-auto text-slate-300" size={42} /><h2 className="mt-4 font-bold text-slate-900">No opportunities yet</h2><p className="mt-1 text-sm text-slate-500">Create the first tender and define its submission checklist.</p></div> : <div className="divide-y divide-slate-200">{tenders.map((tender) => <Link key={tender.id} href={`/admin/tenders/${tender.id}`} className="grid gap-3 p-5 transition hover:bg-white/70 md:grid-cols-[1fr_auto] md:items-center"><div><div className="flex flex-wrap items-center gap-2"><TenderStatusBadge status={tender.status} /><span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{tender.reference_no}</span></div><h2 className="mt-2 font-semibold text-slate-950">{tender.title}</h2><p className="mt-1 text-sm text-slate-600">{tender.category} · Deadline {formatPortalDate(tender.deadline)}</p></div><div className="text-sm font-semibold text-uch-green">{tender.bid_count} bid{tender.bid_count === 1 ? "" : "s"}</div></Link>)}</div>}
    </div>
  </AdminShell>;
}
