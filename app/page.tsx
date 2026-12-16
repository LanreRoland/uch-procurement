import Link from "next/link";
import { Award, Building2, CheckCircle2, ClipboardCheck, FileText, Search, ShieldCheck, UploadCloud } from "lucide-react";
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
  { icon: UploadCloud, title: "Prepare your bid", text: "Upload one document against each requirement and save your work as a draft." },
  { icon: ClipboardCheck, title: "Submit and track", text: "Receive a time-stamped receipt and follow document-level review feedback." },
];

export default async function HomePage() {
  let recentNotices: Notice[] = [];
  let tenders: Array<Tender & { requirement_count: number }> = [];
  if (hasDatabaseConfig()) {
    try {
      [recentNotices, tenders] = await Promise.all([
        listPublishedNotices({ limit: 3 }),
        listPublicTenders("").then((items) => items.slice(0, 3)),
      ]);
    } catch (error) {
      console.error("Unable to load portal content", error);
    }
  }

  return <>
    <Navbar />
    <main>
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

      <section className="border-y border-emerald-900/10 bg-uch-green/95 py-16 text-white"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-300">Live opportunities</p><h2 className="mt-2 font-display text-3xl font-bold">Tender notices accepting bids</h2></div><Link href="/tenders" className="text-base font-semibold text-amber-300 hover:text-white">View all opportunities</Link></div><div className="mt-8 grid gap-5 lg:grid-cols-3">{tenders.length ? tenders.map((tender) => <Link key={tender.id} href={`/tenders/${tender.id}`} className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur transition hover:bg-white/15"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">{tenderIsOpen(tender) ? "Open" : tender.status}</span><span className="px-1 py-1 text-sm text-white/65">{tender.reference_no}</span></div><h3 className="mt-5 font-display text-xl font-bold">{tender.title}</h3><p className="mt-3 text-sm leading-6 text-white/70">Deadline {formatPortalDate(tender.deadline)}</p></Link>) : <div className="rounded-2xl border border-white/15 bg-white/10 p-8 lg:col-span-3"><FileText size={28} className="text-amber-300" /><h3 className="mt-4 text-xl font-bold">No open tender has been published yet</h3><p className="mt-2 text-base text-white/70">Published opportunities will appear here automatically.</p></div>}</div></div></section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow">Official updates</p><h2 className="mt-2 font-display text-3xl font-bold text-slate-950">Recent notices and awards</h2></div><Link href="/notices" className="font-semibold text-uch-green hover:underline">View all notices</Link></div>{recentNotices.length ? <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{recentNotices.map((notice) => <NoticeCard key={notice.id} notice={notice} />)}</div> : <div className="glass-card mt-8 p-10 text-center"><Award size={34} className="mx-auto text-slate-300" /><p className="mt-3 text-base text-slate-500">No public notices are available yet.</p></div>}</section>
    </main>
    <Footer />
  </>;
}
