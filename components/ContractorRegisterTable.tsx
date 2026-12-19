"use client";

import Link from "next/link";
import { Building2, ChevronRight, FileCheck2, Search, Users } from "lucide-react";
import type { ContractorRegistrationSummary } from "@/lib/contractors/admin";

const statusStyles: Record<string, string> = {
  pending_review: "border-blue-200 bg-blue-100 text-blue-800",
  approved: "border-emerald-200 bg-emerald-100 text-emerald-800",
  correction_required: "border-amber-200 bg-amber-100 text-amber-900",
  declined: "border-red-200 bg-red-100 text-red-800",
  draft: "border-slate-200 bg-slate-100 text-slate-700",
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  });
}

function Status({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${statusStyles[status] || statusStyles.draft}`}>{status.replaceAll("_", " ")}</span>;
}

export default function ContractorRegisterTable({ registrations }: { registrations: ContractorRegistrationSummary[] }) {
  const counts = {
    all: registrations.length,
    approved: registrations.filter((item) => item.status === "approved").length,
    pending: registrations.filter((item) => item.status === "pending_review").length,
    attention: registrations.filter((item) => ["correction_required", "declined"].includes(item.status)).length,
  };

  return <>
    <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[
        { label: "Total contractors", value: counts.all, icon: Building2, color: "bg-slate-100 text-slate-700" },
        { label: "Approved", value: counts.approved, icon: FileCheck2, color: "bg-emerald-100 text-emerald-800" },
        { label: "Awaiting review", value: counts.pending, icon: Users, color: "bg-blue-100 text-blue-800" },
        { label: "Needs attention", value: counts.attention, icon: Users, color: "bg-amber-100 text-amber-900" },
      ].map(({ label, value, icon: Icon, color }) => <div key={label} className="glass-card flex items-center gap-4 p-4"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}><Icon size={19} /></span><div><p className="text-2xl font-bold text-slate-950">{value}</p><p className="text-xs font-semibold text-slate-500">{label}</p></div></div>)}
    </div>

    <div className="glass-card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-white/80 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div><h2 className="font-display text-xl font-bold text-slate-950">Registered contractor directory</h2><p className="mt-1 text-sm text-slate-500">Complete company, contact, verification, document, and bid information.</p></div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600"><Search size={15} className="text-uch-green" /> Use your browser&apos;s find command to locate a contractor</div>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[1580px] w-full border-collapse text-left text-sm">
          <caption className="sr-only">Comprehensive register of all UCH procurement contractors</caption>
          <thead className="sticky top-0 z-10 bg-slate-100 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-600">
            <tr>
              <th className="border-b border-slate-200 px-4 py-3">No.</th>
              <th className="border-b border-slate-200 px-4 py-3">Company and account</th>
              <th className="border-b border-slate-200 px-4 py-3">CAC number</th>
              <th className="border-b border-slate-200 px-4 py-3">Authorized contact</th>
              <th className="border-b border-slate-200 px-4 py-3">Registered address</th>
              <th className="border-b border-slate-200 px-4 py-3">Verification</th>
              <th className="border-b border-slate-200 px-4 py-3 text-center">Documents</th>
              <th className="border-b border-slate-200 px-4 py-3 text-center">Bids</th>
              <th className="border-b border-slate-200 px-4 py-3">Lifecycle dates</th>
              <th className="border-b border-slate-200 px-4 py-3">Review record</th>
              <th className="border-b border-slate-200 px-4 py-3"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white/70">
            {registrations.map((item, index) => <tr key={item.user_id} className="align-top transition hover:bg-uch-green-light/30">
              <td className="whitespace-nowrap px-4 py-4 font-bold text-slate-400">{String(index + 1).padStart(2, "0")}</td>
              <td className="px-4 py-4"><p className="max-w-52 font-bold text-slate-950">{item.company_name}</p><a href={`mailto:${item.account_email}`} className="mt-1 block max-w-52 break-all text-xs text-uch-green hover:underline">{item.account_email}</a><p className="mt-2 text-[11px] text-slate-500">Registered {formatDate(item.created_at)}</p></td>
              <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-800">{item.cac_number}</td>
              <td className="px-4 py-4"><p className="font-semibold text-slate-900">{item.contact_name}</p><a href={`mailto:${item.contact_email}`} className="mt-1 block max-w-52 break-all text-xs text-uch-green hover:underline">{item.contact_email}</a><a href={`tel:${item.contact_phone}`} className="mt-1 block text-xs text-slate-600 hover:text-uch-green">{item.contact_phone}</a></td>
              <td className="px-4 py-4"><p className="max-w-60 whitespace-normal text-xs leading-5 text-slate-700">{item.registered_address}</p></td>
              <td className="px-4 py-4"><Status status={item.status} />{item.review_reason && <p className="mt-2 max-w-56 whitespace-pre-wrap text-xs leading-5 text-slate-600">{item.review_reason}</p>}</td>
              <td className="px-4 py-4 text-center"><span className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 font-bold ${item.document_count ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>{item.document_count}</span></td>
              <td className="px-4 py-4 text-center"><p className="font-bold text-slate-900">{item.submitted_bid_count}/{item.bid_count}</p><p className="mt-1 text-[10px] text-slate-500">submitted / started</p></td>
              <td className="px-4 py-4 text-xs leading-5"><p><span className="font-semibold text-slate-500">Submitted:</span><br />{formatDate(item.submitted_at)}</p><p className="mt-2"><span className="font-semibold text-slate-500">Updated:</span><br />{formatDate(item.updated_at)}</p></td>
              <td className="px-4 py-4 text-xs leading-5"><p className="font-semibold text-slate-800">{item.reviewed_by || "Not reviewed"}</p><p className="mt-1 text-slate-500">{formatDate(item.reviewed_at)}</p></td>
              <td className="px-4 py-4"><Link href={`/admin/contractors/${item.user_id}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-uch-green/25 bg-white px-3 py-2 text-xs font-bold text-uch-green transition hover:bg-uch-green hover:text-white">Full record <ChevronRight size={14} /></Link></td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </div>
  </>;
}
