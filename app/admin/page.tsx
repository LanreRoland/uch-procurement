import Link from "next/link";
import { Award, Building2, Trophy, Users } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { BidStatusBadge, TenderStatusBadge } from "@/components/AdminStatusBadge";
import { requireAdmin } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";
import { formatPortalDate } from "@/lib/procurement";
import WelcomeBanner from "@/components/WelcomeBanner";
import AdminCreateMenu from "@/components/AdminCreateMenu";
import MonthlyAwardsChart from "@/components/MonthlyAwardsChart";

interface AwardedProject {
  id: string;
  title: string;
  reference_no: string;
  bidder_count: string;
  accepted_count: string;
  awarded_companies: string | null;
}

interface ContractorParticipation {
  user_id: string;
  company_name: string;
  submission_count: string;
  accepted_count: string;
}

interface MonthlyAward {
  month_key: string;
  month_label: string;
  award_count: number;
  awards: Array<{ contractor_name: string; tender_title: string; awarded_at: string }>;
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const admin = await requireAdmin();
  const queryParams = await searchParams;
  const [awardedProjects, contractorParticipation, queue, recentTenders, monthlyAwards] = await Promise.all([
    query<AwardedProject>(
      `SELECT t.id, t.title, t.reference_no,
        count(b.id) FILTER (WHERE b.status IN ('technical_submitted','technical_approved','technical_declined','financial_draft','financial_submitted','financial_declined','awarded'))::text AS bidder_count,
        count(b.id) FILTER (WHERE b.status = 'awarded')::text AS accepted_count,
        string_agg(p.company_name, ', ' ORDER BY p.company_name) FILTER (WHERE b.status = 'awarded') AS awarded_companies
       FROM tenders t
       LEFT JOIN bids b ON b.tender_id = t.id
       LEFT JOIN contractor_profiles p ON p.user_id = b.contractor_id
       WHERE t.status = 'awarded'
       GROUP BY t.id ORDER BY t.updated_at DESC LIMIT 8`,
    ),
    query<ContractorParticipation>(
      `SELECT p.user_id, p.company_name,
        count(b.id) FILTER (WHERE b.status IN ('technical_submitted','technical_approved','technical_declined','financial_draft','financial_submitted','financial_declined','awarded'))::text AS submission_count,
        count(b.id) FILTER (WHERE b.status = 'awarded')::text AS accepted_count
       FROM contractor_profiles p JOIN bids b ON b.contractor_id = p.user_id
       WHERE b.status IN ('technical_submitted','technical_approved','technical_declined','financial_draft','financial_submitted','financial_declined','awarded')
       GROUP BY p.user_id, p.company_name
       ORDER BY count(b.id) FILTER (WHERE b.status = 'awarded') DESC,
                count(b.id) FILTER (WHERE b.status IN ('technical_submitted','technical_approved','technical_declined','financial_draft','financial_submitted','financial_declined','awarded')) DESC,
                p.company_name LIMIT 10`,
    ),
    query<{ id: string; company_name: string; tender_title: string; status: string; receipt_no: string | null }>(
      `SELECT b.id, p.company_name, t.title AS tender_title, b.status, COALESCE(b.receipt_no, b.document_receipt_no) AS receipt_no
       FROM bids b JOIN contractor_profiles p ON p.user_id = b.contractor_id JOIN tenders t ON t.id = b.tender_id
       WHERE b.status IN ('documents_submitted','technical_submitted','financial_submitted')
       ORDER BY COALESCE(b.financial_submitted_at, b.technical_submitted_at, b.documents_submitted_at) DESC NULLS LAST LIMIT 5`,
    ),
    query<{ id: string; title: string; reference_no: string; status: string; deadline: string }>(
      "SELECT id, title, reference_no, status, deadline FROM tenders ORDER BY created_at DESC LIMIT 5",
    ),
    query<MonthlyAward>(
      `WITH months AS (
         SELECT generate_series(
           date_trunc('month', now()) - interval '11 months',
           date_trunc('month', now()),
           interval '1 month'
         ) AS month_start
       )
       SELECT to_char(months.month_start, 'YYYY-MM') AS month_key,
              to_char(months.month_start, 'Mon YY') AS month_label,
              count(b.id)::int AS award_count,
              COALESCE(
                json_agg(json_build_object(
                  'contractor_name', p.company_name,
                  'tender_title', t.title,
                  'awarded_at', b.awarded_at
                ) ORDER BY b.awarded_at) FILTER (WHERE b.id IS NOT NULL),
                '[]'::json
              ) AS awards
       FROM months
       LEFT JOIN bids b ON b.status = 'awarded'
         AND b.awarded_at >= months.month_start
         AND b.awarded_at < months.month_start + interval '1 month'
       LEFT JOIN contractor_profiles p ON p.user_id = b.contractor_id
       LEFT JOIN tenders t ON t.id = b.tender_id
       GROUP BY months.month_start
       ORDER BY months.month_start`,
    ),
  ]);
  const maxSubmissions = Math.max(1, ...contractorParticipation.rows.map((item) => Number(item.submission_count)));

  return <AdminShell username={admin.username}>
    {queryParams.welcome === "1" && <WelcomeBanner name={admin.username} message="Your procurement control centre is ready. Review activity and continue with the next priority." />}
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow">Procurement control centre</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">Administrator dashboard</h1><p className="mt-1 text-base text-slate-600">Award outcomes and contractor participation at a glance.</p></div><AdminCreateMenu /></div>

    <MonthlyAwardsChart data={monthlyAwards.rows} />

    <div className="mt-8 grid gap-7 xl:grid-cols-2">
      <section className="glass-card overflow-hidden">
        <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-5"><span className="rounded-xl bg-amber-100 p-2.5 text-amber-800"><Award size={21} /></span><div><h2 className="font-bold text-slate-950">Awarded projects</h2><p className="mt-0.5 text-sm text-slate-500">Awards compared with contractors who submitted bids</p></div></div>
        <div className="divide-y divide-slate-200">{awardedProjects.rows.length ? awardedProjects.rows.map((project) => <Link key={project.id} href={`/admin/tenders/${project.id}`} className="interactive-row block p-5">
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-uch-green">{project.reference_no}</p><p className="mt-1 font-semibold text-slate-950">{project.title}</p></div><Trophy size={19} className="shrink-0 text-amber-600" /></div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">{project.bidder_count} evaluated</span><span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-900">{project.accepted_count} awarded</span></div>
          <p className="mt-2 text-xs text-slate-500">Awarded to: {project.awarded_companies || "No accepted contractor recorded"}</p>
        </Link>) : <div className="p-8 text-center"><Award className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm font-semibold text-slate-600">No project has been marked as awarded yet.</p></div>}</div>
      </section>

      <section className="glass-card overflow-hidden">
        <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-5"><span className="rounded-xl bg-uch-green-light p-2.5 text-uch-green"><Users size={21} /></span><div><h2 className="font-bold text-slate-950">Contractor bid participation</h2><p className="mt-0.5 text-sm text-slate-500">Submitted bids and successful outcomes by contractor</p></div></div>
        <div className="divide-y divide-slate-200">{contractorParticipation.rows.length ? contractorParticipation.rows.map((contractor) => <Link key={contractor.user_id} href={`/admin/contractors/${contractor.user_id}`} className="interactive-row block p-5">
          <div className="flex items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><span className="rounded-lg bg-slate-100 p-2 text-slate-600"><Building2 size={17} /></span><p className="truncate font-semibold text-slate-950">{contractor.company_name}</p></div><div className="shrink-0 text-right"><p className="text-sm font-bold text-slate-900">{contractor.submission_count} bids</p><p className="text-xs font-semibold text-amber-700">{contractor.accepted_count} awarded</p></div></div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-uch-green" style={{ width: `${Math.max(8, (Number(contractor.submission_count) / maxSubmissions) * 100)}%` }} /></div>
        </Link>) : <div className="p-8 text-center"><Users className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm font-semibold text-slate-600">No contractor has submitted a bid yet.</p></div>}</div>
      </section>
    </div>

    <div className="mt-8 grid gap-7 lg:grid-cols-2">
      <section className="glass-card overflow-hidden"><div className="flex items-center justify-between border-b border-slate-200 px-6 py-5"><div><h2 className="font-bold text-slate-950">Recent opportunities</h2><p className="mt-1 text-sm text-slate-500">Latest tender activity</p></div><Link href="/admin/tenders" className="text-sm font-semibold text-uch-green hover:underline">View all</Link></div><div className="divide-y divide-slate-200">{recentTenders.rows.length ? recentTenders.rows.map((tender) => <Link key={tender.id} href={`/admin/tenders/${tender.id}`} className="interactive-row block p-5"><div className="flex items-center justify-between gap-3"><p className="font-semibold text-slate-950">{tender.title}</p><TenderStatusBadge status={tender.status} /></div><p className="mt-2 text-sm text-slate-500">{tender.reference_no} · Deadline {formatPortalDate(tender.deadline)}</p></Link>) : <p className="p-8 text-sm text-slate-500">No opportunity has been created.</p>}</div></section>
      <section className="glass-card overflow-hidden"><div className="border-b border-slate-200 px-6 py-5"><h2 className="font-bold text-slate-950">Procurement review queue</h2><p className="mt-1 text-sm text-slate-500">Supporting documents and final bids requiring attention</p></div><div className="divide-y divide-slate-200">{queue.rows.length ? queue.rows.map((bid) => <Link key={bid.id} href={`/admin/bids/${bid.id}`} className="interactive-row block p-5"><div className="flex items-center justify-between gap-3"><p className="font-semibold text-slate-950">{bid.company_name}</p><BidStatusBadge status={bid.status} /></div><p className="mt-2 text-sm text-slate-500">{bid.tender_title} · {bid.receipt_no || "No receipt"}</p></Link>) : <p className="p-8 text-sm text-slate-500">Nothing is awaiting review.</p>}</div></section>
    </div>
  </AdminShell>;
}
