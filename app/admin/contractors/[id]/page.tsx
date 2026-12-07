import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileCheck2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import ContractorReviewForm from "@/components/ContractorReviewForm";
import { requireAdmin } from "@/lib/cms/auth";
import { getContractorRegistration } from "@/lib/contractors/admin";

export default async function ContractorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const { profile, document } = await getContractorRegistration(id);
  if (!profile) notFound();
  const fields = [["Company name", profile.company_name], ["CAC number", profile.cac_number], ["Authorized contact", profile.contact_name], ["Contact email", profile.contact_email], ["Contact phone", profile.contact_phone], ["Registered address", profile.registered_address]];
  return <AdminShell username={admin.username}>
    <Link href="/admin/contractors" className="text-sm font-semibold text-uch-green hover:underline">← Contractor registrations</Link>
    <div className="mb-7 mt-5"><h1 className="font-display text-2xl font-bold text-gray-900">{profile.company_name}</h1><p className="mt-1 text-sm text-gray-500">Submitted {profile.submitted_at ? new Date(profile.submitted_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" }) : "Not submitted"}</p></div>
    <div className="grid gap-7 lg:grid-cols-[1fr_380px]">
      <div className="space-y-7">
        <section className="card p-6"><h2 className="font-display text-lg font-bold text-gray-900">Company details</h2><dl className="mt-5 grid gap-5 sm:grid-cols-2">{fields.map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase tracking-wider text-gray-400">{label}</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-gray-800">{value}</dd></div>)}</dl></section>
        <section className="card p-6"><h2 className="font-display text-lg font-bold text-gray-900">CAC document</h2>{document ? <div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-gray-200 bg-gray-50 p-4"><div className="flex min-w-0 items-center gap-3"><FileCheck2 className="shrink-0 text-green-700" /><div className="min-w-0"><p className="truncate text-sm font-semibold">{document.original_name}</p><p className="text-xs text-gray-500">{document.mime_type} · {(document.size_bytes / 1024).toFixed(1)} KB</p></div></div><Link href={`/admin/contractors/${id}/document`} className="btn-secondary shrink-0 px-3 py-2 text-xs"><Download size={14} /> Secure view</Link></div> : <p className="mt-4 text-sm text-red-700">No CAC document was uploaded.</p>}</section>
      </div>
      <div>{profile.status === "pending_review" ? <ContractorReviewForm userId={profile.user_id} /> : <div className="card p-6"><p className="text-xs font-semibold uppercase tracking-widest text-gray-400">Current status</p><p className="mt-2 font-semibold capitalize text-gray-900">{profile.status.replaceAll("_", " ")}</p>{profile.review_reason && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-600">{profile.review_reason}</p>}</div>}</div>
    </div>
  </AdminShell>;
}
