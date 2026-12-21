import Link from "next/link";
import { ArrowRight, Award, BriefcaseBusiness, Building2, CalendarClock, CheckCircle2, ClipboardCheck, Search, ShieldCheck, UploadCloud } from "lucide-react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import NoticeCard from "@/components/NoticeCard";
import { hasDatabaseConfig } from "@/lib/cms/db";
import { listPublishedNotices } from "@/lib/cms/notices";
import type { Notice } from "@/lib/cms/types";
import { formatPortalDate, listPublicTenders, tenderIsOpen, type Tender } from "@/lib/procurement";

export const dynamic = "force-dynamic";

const journey = [
  { icon: Building2, title: "Verify your company", text: "Create an account, register the company, and submit CAC evidence for approval." },
  { icon: Search, title: "Find an opportunity", text: "Review open tenders, deadlines, eligibility information, and the exact checklist." },
  { icon: UploadCloud, title: "Verify documents", text: "Submit the required supporting documents for Procurement review before preparing your bid." },
  { icon: ClipboardCheck, title: "Submit and track", text: "Receive a time-stamped receipt and follow document-level review feedback." },
];

export default async function HomePage() {
  let recentNotices: Notice[] = [];
  let tenders: Array<Tender & { requirement_count: number }> = [];
  if (hasDatabaseConfig()) {
    try {
      [recentNotices, tenders] = await Promise.all([
        listPublishedNotices({ limit: 3, activeOnly: true }),
        listPublicTenders(""),
      ]);
    } catch (error) {
      console.error("Unable to load portal content", error);
    }
  }
  const openTenders = tenders.filter(tenderIsOpen);
  const nextDeadline = openTenders[0]?.deadline;

  return <>
    <Navbar />
    <main className="public-palette">
      <section className="page-hero relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-black/15 to-transparent" />
        <div className="relative mx-auto max-w-7xl px-4 py-24 text-white sm:px-6 lg:px-8 lg:py-32">
          <div className="max-w-3xl">
            <p className="text-sm font-bold uppercase tracking-[0.24em] text-amber-300">University College Hospital, Ibadan</p>
            <h1 className="mt-5 font-display text-4xl font-bold leading-tight sm:text-6xl">Transparent procurement.<br />One controlled workflow.</h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-white/85">Discover opportunities, complete tender-specific requirements, submit bids securely, and receive clear review feedback from the UCH Procurement Department.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row"><Link href="/tenders" className="btn-gold justify-center">Browse opportunities</Link><Link href="/contractor/register" className="btn-secondary justify-center border-white/50 bg-white/10 text-white hover:bg-white hover:text-uch-green">Register as a contractor</Link></div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/80"><span className="flex items-center gap-2"><ShieldCheck size={18} className="text-amber-300" /> Private contractor documents</span><span className="flex items-center gap-2"><CheckCircle2 size={18} className="text-amber-300" /> Time-stamped submissions</span></div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl"><p className="eyebrow">How it works</p><h2 className="mt-2 font-display text-3xl font-bold text-slate-950 sm:text-4xl">From registration to review</h2><p className="mt-3 text-base leading-7 text-slate-600">The portal keeps every procurement step visible and traceable for contractors and the procurement team.</p></div>
        <div className="mt-9 grid gap-5 md:grid-cols-2 lg:grid-cols-4">{journey.map(({ icon: Icon, title, text }) => <article key={title} className="glass-card p-6"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-uch-green text-white"><Icon size={21} /></span><h3 className="mt-5 text-lg font-bold text-slate-950">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}</div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"><div className="relative overflow-hidden rounded-3xl bg-uch-green px-6 py-8 text-white shadow-xl sm:px-8 lg:px-10"><div className="absolute -right-16 -top-24 h-64 w-64 rounded-full border-[40px] border-white/5" /><div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between"><div className="flex items-start gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-amber-300"><BriefcaseBusiness size={24} /></span><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Opportunity search</p><h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">{openTenders.length ? `${openTenders.length} open ${openTenders.length === 1 ? "opportunity" : "opportunities"}` : "No opportunities currently open"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">Use the Opportunities page to search, review requirements, check deadlines, and begin an application.</p>{nextDeadline && <p className="mt-3 flex items-center gap-2 text-sm font-medium text-white/85"><CalendarClock size={16} className="text-amber-300" /> Next deadline: {formatPortalDate(nextDeadline)}</p>}</div></div><Link href="/tenders" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-uch-gold px-6 py-3 font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-uch-gold-dark">View opportunities <ArrowRight size={18} /></Link></div></div></section>

      <section className="border-t border-slate-200 bg-white/70"><div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow">Official publication desk</p><h2 className="mt-2 font-display text-3xl font-bold text-slate-950">Notices, awards and adverts</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">The latest official procurement publications from University College Hospital, with clear deadline status and downloadable PDF copies.</p></div><Link href="/notices" className="inline-flex items-center gap-2 rounded-xl border border-uch-green/20 bg-uch-green-light px-4 py-2.5 font-semibold text-uch-green transition hover:bg-uch-green hover:text-white">Open notice board <ArrowRight size={17} /></Link></div>{recentNotices.length ? <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{recentNotices.map((notice) => <NoticeCard key={notice.id} notice={notice} />)}</div> : <div className="glass-card mt-8 p-10 text-center"><Award size={34} className="mx-auto text-slate-300" /><p className="mt-3 text-base text-slate-500">No public notices are available yet.</p></div>}</div></section>
    </main>
    <Footer />
  </>;
}
