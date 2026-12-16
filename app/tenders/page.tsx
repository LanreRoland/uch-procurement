import Link from "next/link";
import { CalendarClock, Search } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { formatPortalDate, listPublicTenders, tenderIsOpen } from "@/lib/procurement";

export const dynamic = "force-dynamic";

export default async function TendersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  let tenders: Awaited<ReturnType<typeof listPublicTenders>> = [];
  try {
    tenders = await listPublicTenders(q);
  } catch (error) {
    console.error("Unable to load public opportunities", error);
  }
  return <><Navbar /><main className="portal-shell min-h-[70vh]"><section className="page-hero"><div className="mx-auto max-w-7xl px-4 py-16 text-white sm:px-6 lg:px-8"><p className="text-xs font-bold uppercase tracking-[0.24em] text-amber-300">Open contracting</p><h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">Procurement opportunities</h1><p className="mt-4 max-w-2xl text-lg leading-7 text-white/85">Search current tenders, review eligibility requirements, and submit a complete bid through the contractor portal.</p></div></section><div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"><form className="glass-card flex flex-col gap-3 p-4 sm:flex-row"><label className="sr-only" htmlFor="q">Search opportunities</label><div className="relative flex-1"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input id="q" name="q" defaultValue={q} className="form-input pl-11" placeholder="Search by title, reference, or category" /></div><button className="btn-primary justify-center">Search</button></form><div className="mt-8 grid gap-5 lg:grid-cols-2">{tenders.map((tender) => { const open = tenderIsOpen(tender); return <Link key={tender.id} href={`/tenders/${tender.id}`} className="glass-card group p-6 transition hover:-translate-y-0.5 hover:border-uch-green/30"><div className="flex flex-wrap items-center gap-2"><span className={`status-pill ${open ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{open ? "Open" : tender.status}</span><span className="text-xs font-bold uppercase tracking-wider text-slate-500">{tender.reference_no}</span></div><h2 className="mt-4 font-display text-2xl font-bold text-slate-950 transition group-hover:text-uch-green">{tender.title}</h2><p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{tender.summary}</p><div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm"><span className="font-medium text-slate-600">{tender.category}</span><span className="flex items-center gap-2 font-semibold text-slate-800"><CalendarClock size={16} className="text-uch-green" /> {formatPortalDate(tender.deadline)}</span></div></Link>; })}</div>{tenders.length === 0 && <div className="glass-card mt-8 p-14 text-center"><h2 className="font-display text-2xl font-bold text-slate-900">No matching opportunities</h2><p className="mt-2 text-sm text-slate-600">Try another search or check back for newly published tenders.</p></div>}</div></main><Footer /></>;
}
