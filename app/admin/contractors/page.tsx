import Link from "next/link";
import { Building2, Download } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireAdmin } from "@/lib/cms/auth";
import { listContractorRegistrations } from "@/lib/contractors/admin";

export default async function ContractorRegistrationsPage() {
  const admin = await requireAdmin();
  const registrations = await listContractorRegistrations();
  return <AdminShell username={admin.username}>
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow">Company onboarding</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">Contractor verification</h1><p className="mt-1 text-base text-slate-600">Review submitted company details and CAC documentation.</p></div><Link href="/admin/contractors/export" className="btn-secondary shrink-0"><Download size={17} /> Export contractors PDF</Link></div>
    <div className="glass-card overflow-hidden">{registrations.length === 0 ? <div className="p-12 text-center"><Building2 className="mx-auto text-slate-300" size={34} /><p className="mt-3 text-sm text-slate-500">No contractor registrations yet.</p></div> : <div className="divide-y divide-slate-200">{registrations.map((item) => <Link key={item.user_id} href={`/admin/contractors/${item.user_id}`} className="block p-5 hover:bg-white/70"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-950">{item.company_name}</p><Status status={item.status} /></div><p className="mt-2 text-sm text-slate-600">CAC {item.cac_number} · {item.contact_name} · {item.document_count} document{item.document_count === 1 ? "" : "s"}</p></Link>)}</div>}</div>
  </AdminShell>;
}

function Status({ status }: { status: string }) {
  const styles: Record<string, string> = { pending_review: "bg-blue-100 text-blue-800", approved: "bg-green-100 text-green-800", correction_required: "bg-amber-100 text-amber-900", declined: "bg-red-100 text-red-800", draft: "bg-gray-100 text-gray-700" };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wider ${styles[status] || styles.draft}`}>{status.replaceAll("_", " ")}</span>;
}
