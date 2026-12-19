import Link from "next/link";
import { Building2, Download } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import ContractorRegisterTable from "@/components/ContractorRegisterTable";
import { requireAdmin } from "@/lib/cms/auth";
import { listContractorRegistrations } from "@/lib/contractors/admin";

export default async function ContractorRegistrationsPage() {
  const admin = await requireAdmin();
  const registrations = await listContractorRegistrations();
  return <AdminShell username={admin.username}>
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow">Company onboarding</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">Contractor register</h1><p className="mt-1 text-base text-slate-600">A comprehensive directory of every registered contractor and their procurement activity.</p></div><Link href="/admin/contractors/export" className="btn-secondary shrink-0"><Download size={17} /> Export contractors PDF</Link></div>
    {registrations.length === 0 ? <div className="glass-card p-12 text-center"><Building2 className="mx-auto text-slate-300" size={34} /><p className="mt-3 text-sm text-slate-500">No contractor registrations yet.</p></div> : <ContractorRegisterTable registrations={registrations} />}
  </AdminShell>;
}
