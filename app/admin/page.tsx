import Link from "next/link";
import { BriefcaseBusiness, Building2, FileCheck2, FileText } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { BidStatusBadge, TenderStatusBadge } from "@/components/AdminStatusBadge";
import { requireAdmin } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";
import { formatPortalDate } from "@/lib/procurement";
import WelcomeBanner from "@/components/WelcomeBanner";
import AdminCreateMenu from "@/components/AdminCreateMenu";

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const admin = await requireAdmin();
  const queryParams = await searchParams;
  const [summary, queue, recentTenders] = await Promise.all([
    query<{ tenders: string; open_tenders: string; pending_contractors: string; submitted_bids: string }>(
      `SELECT
        (SELECT count(*) FROM tenders)::text AS tenders,
        (SELECT count(*) FROM tenders WHERE status = 'open' AND deadline > now())::text AS open_tenders,
        (SELECT count(*) FROM contractor_profiles WHERE status = 'pending_review')::text AS pending_contractors,
        (SELECT count(*) FROM bids WHERE status IN ('submitted','under_review','clarification_required'))::text AS submitted_bids`,
    ),
    query<{ id: string; company_name: string; tender_title: string; status: string; receipt_no: string | null }>(
      `SELECT b.id, p.company_name, t.title AS tender_title, b.status, b.receipt_no
       FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id JOIN tenders t ON t.id = b.tender_id
       WHERE b.status <> 'draft' ORDER BY b.submitted_at DESC NULLS LAST LIMIT 5`,
    ),
    query<{ id: string; title: string; reference_no: string; status: string; deadline: string }>(
      "SELECT id, title, reference_no, status, deadline FROM tenders ORDER BY created_at DESC LIMIT 5",
    ),
  ]);
  const stats = summary.rows[0];

  return <AdminShell username={admin.username}>
    {queryParams.welcome === "1" && <WelcomeBanner name={admin.username} message="Your procurement control centre is ready. Review activity and continue with the next priority." />}
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow">Procurement control centre</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">Administrator dashboard</h1><p className="mt-1 text-base text-slate-600">Review activity and continue the next procurement task.</p></div><AdminCreateMenu /></div>
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{[
      { label: "All opportunities", value: stats.tenders, icon: BriefcaseBusiness, href: "/admin/tenders" },
      { label: "Open tenders", value: stats.open_tenders, icon: FileText, href: "/admin/tenders" },
      { label: "Contractors awaiting review", value: stats.pending_contractors, icon: Building2, href: "/admin/contractors" },
      { label: "Bids in review", value: stats.submitted_bids, icon: FileCheck2, href: "/admin/tenders" },
    ].map(({ label, value, icon: Icon, href }) => <Link key={label} href={href} className="glass-card group p-6 hover:-translate-y-1 hover:border-uch-green/30"><span className="inline-flex rounded-xl bg-uch-green-light p-2.5 text-uch-green transition duration-300 group-hover:rotate-3 group-hover:scale-110 group-hover:bg-uch-green group-hover:text-white"><Icon size={21} /></span><p className="mt-4 text-3xl font-bold text-slate-950 transition-colors group-hover:text-uch-green">{value}</p><p className="mt-1 text-sm font-medium text-slate-600">{label}</p></Link>)}</div>
    <div className="mt-8 grid gap-7 lg:grid-cols-2">
      <section className="glass-card overflow-hidden"><div className="flex items-center justify-between border-b border-slate-200 px-6 py-5"><div><h2 className="font-bold text-slate-950">Recent opportunities</h2><p className="mt-1 text-sm text-slate-500">Latest tender activity</p></div><Link href="/admin/tenders" className="text-sm font-semibold text-uch-green hover:underline">View all</Link></div><div className="divide-y divide-slate-200">{recentTenders.rows.length ? recentTenders.rows.map((tender) => <Link key={tender.id} href={`/admin/tenders/${tender.id}`} className="interactive-row block p-5"><div className="flex items-center justify-between gap-3"><p className="font-semibold text-slate-950">{tender.title}</p><TenderStatusBadge status={tender.status} /></div><p className="mt-2 text-sm text-slate-500">{tender.reference_no} · Deadline {formatPortalDate(tender.deadline)}</p></Link>) : <p className="p-8 text-sm text-slate-500">No opportunity has been created.</p>}</div></section>
      <section className="glass-card overflow-hidden"><div className="flex items-center justify-between border-b border-slate-200 px-6 py-5"><div><h2 className="font-bold text-slate-950">Bid review queue</h2><p className="mt-1 text-sm text-slate-500">Submitted bids requiring attention</p></div></div><div className="divide-y divide-slate-200">{queue.rows.length ? queue.rows.map((bid) => <Link key={bid.id} href={`/admin/bids/${bid.id}`} className="interactive-row block p-5"><div className="flex items-center justify-between gap-3"><p className="font-semibold text-slate-950">{bid.company_name}</p><BidStatusBadge status={bid.status} /></div><p className="mt-2 text-sm text-slate-500">{bid.tender_title} · {bid.receipt_no || "No receipt"}</p></Link>) : <p className="p-8 text-sm text-slate-500">No submitted bid is awaiting review.</p>}</div></section>
    </div>
  </AdminShell>;
}
