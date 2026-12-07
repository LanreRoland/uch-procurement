import Link from "next/link";
import { Building2, ChevronRight } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireAdmin } from "@/lib/cms/auth";
import { listContractorRegistrations } from "@/lib/contractors/admin";

export default async function ContractorRegistrationsPage() {
  const admin = await requireAdmin();
  const registrations = await listContractorRegistrations();
  return <AdminShell username={admin.username}>
    <div className="mb-8"><h1 className="font-display text-2xl font-bold text-gray-900">Contractor verification</h1><p className="mt-1 text-sm text-gray-500">Review submitted company details and CAC documentation.</p></div>
    <div className="card overflow-hidden">
      {registrations.length === 0 ? <div className="p-12 text-center"><Building2 className="mx-auto text-gray-300" size={34} /><p className="mt-3 text-sm text-gray-500">No contractor registrations yet.</p></div> : <div className="divide-y divide-gray-100">{registrations.map((item) => <Link key={item.user_id} href={`/admin/contractors/${item.user_id}`} className="flex items-center justify-between gap-5 p-5 hover:bg-gray-50"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="truncate font-semibold text-gray-900">{item.company_name}</p><Status status={item.status} /></div><p className="mt-1 text-xs text-gray-500">CAC {item.cac_number} · {item.contact_name} · {item.document_count} document</p></div><ChevronRight size={18} className="shrink-0 text-gray-400" /></Link>)}</div>}
    </div>
  </AdminShell>;
}

function Status({ status }: { status: string }) {
  const styles: Record<string, string> = { pending_review: "bg-blue-100 text-blue-800", approved: "bg-green-100 text-green-800", correction_required: "bg-amber-100 text-amber-900", declined: "bg-red-100 text-red-800", draft: "bg-gray-100 text-gray-700" };
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${styles[status] || styles.draft}`}>{status.replaceAll("_", " ")}</span>;
}
