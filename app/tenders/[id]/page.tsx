import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, CheckCircle2, FileCheck2, LogIn, ShieldCheck, UserPlus } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { startBidAction } from "@/app/contractor/bids/actions";
import { getContractorSession } from "@/lib/contractors/auth";
import { contractorAuthHref } from "@/lib/contractors/redirect";
import { query } from "@/lib/cms/db";
import { formatPortalDate, getTender, tenderAvailability } from "@/lib/procurement";

export const dynamic = "force-dynamic";

export default async function TenderDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  const { id } = await params;
  const queryParams = await searchParams;
  const [{ tender, requirements, addenda }, contractor] = await Promise.all([getTender(id), getContractorSession()]);
  if (!tender) notFound();
  const profileStatus = contractor
    ? (await query<{ status: string }>("SELECT status FROM contractor_profiles WHERE user_id = $1 LIMIT 1", [contractor.id])).rows[0]?.status ?? "draft"
    : null;
  const availability = tenderAvailability(tender);
  const open = availability === "open";
  const availabilityLabel = open ? "Open for submissions" : availability === "scheduled" ? "Opens soon" : tender.status === "open" ? "Deadline passed" : tender.status;
  const opportunityPath = `/tenders/${tender.id}`;

  return <>
    <Navbar />
    <main className="portal-shell min-h-[70vh]">
      <section className="page-hero"><div className="mx-auto max-w-7xl px-4 py-14 text-white sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2"><span className={`status-pill ${open ? "bg-emerald-100 text-emerald-900" : availability === "scheduled" ? "bg-amber-100 text-amber-950" : "bg-white/15 text-white"}`}>{availabilityLabel}</span><span className="text-sm font-bold uppercase tracking-wider text-white/70">{tender.reference_no}</span></div>
        <h1 className="mt-4 max-w-4xl font-display text-3xl font-bold sm:text-5xl">{tender.title}</h1>
        <p className="mt-4 max-w-3xl text-lg leading-7 text-white/80">{tender.summary}</p>
      </div></section>
      <div className="mx-auto grid max-w-7xl gap-7 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_340px] lg:px-8">
        <div className="space-y-7">
          {queryParams.notice === "not-open" && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-950">This opportunity is not currently accepting submissions. Check the opening time and deadline below.</div>}
          <section className="glass-card p-6 sm:p-8"><h2 className="font-display text-2xl font-bold text-slate-950">Scope and instructions</h2><div className="mt-4 whitespace-pre-wrap text-base leading-7 text-slate-700">{tender.description}</div></section>
          <section className="glass-card p-6 sm:p-8"><div className="flex items-center gap-3"><FileCheck2 className="text-uch-green" /><h2 className="font-display text-2xl font-bold text-slate-950">Required submission documents</h2></div><div className="mt-6 space-y-4">{requirements.map((item, index) => <div key={item.id} className="flex gap-3 rounded-xl border border-slate-200 bg-white/75 p-4"><CheckCircle2 size={20} className="mt-0.5 shrink-0 text-uch-green" /><div><p className="font-semibold text-slate-950">{index + 1}. {item.title}</p>{item.description && <p className="mt-1 text-sm leading-6 text-slate-600">{item.description}</p>}</div></div>)}</div></section>
          {addenda.length > 0 && <section className="glass-card p-6 sm:p-8"><h2 className="font-display text-2xl font-bold text-slate-950">Addenda and clarifications</h2><div className="mt-5 space-y-4">{addenda.map((item) => <article key={item.id} className="rounded-xl border border-amber-200 bg-amber-50/90 p-5"><h3 className="font-bold text-amber-950">{item.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-amber-900">{item.body}</p><p className="mt-3 text-xs font-medium text-amber-800">Published {formatPortalDate(item.published_at)}</p></article>)}</div></section>}
        </div>
        <aside className="space-y-5">
          <div className="glass-card p-6"><h2 className="font-bold text-slate-950">Key information</h2><dl className="mt-5 space-y-4 text-sm"><div><dt className="text-slate-500">Category</dt><dd className="mt-1 font-semibold text-slate-900">{tender.category}</dd></div><div><dt className="text-slate-500">Procuring department</dt><dd className="mt-1 font-semibold text-slate-900">{tender.department}</dd></div><div><dt className="flex items-center gap-2 text-slate-500"><CalendarClock size={15} /> Submission deadline</dt><dd className="mt-1 font-semibold text-slate-900">{formatPortalDate(tender.deadline)}</dd></div></dl>
            {open ? contractor ? profileStatus === "approved" ? (
              <form action={startBidAction} className="mt-6">
                <input type="hidden" name="tender_id" value={tender.id} />
                <button className="btn-primary w-full justify-center" type="submit">Start or continue application</button>
              </form>
            ) : (
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="font-bold text-amber-950">Company verification required</p>
                <p className="mt-2 text-sm leading-6 text-amber-900">{profileStatus === "pending_review" ? "Your registration is awaiting Procurement review. You can apply once it is approved." : "Complete and submit your company registration before applying for this opportunity."}</p>
                <Link href="/contractor/dashboard?notice=verification-required" className="btn-secondary mt-4 w-full justify-center">Open contractor dashboard</Link>
              </div>
            ) : (
              <div className="mt-6 space-y-3 border-t border-slate-200 pt-5">
                <div><p className="font-bold text-slate-950">Ready to apply?</p><p className="mt-1 text-sm leading-6 text-slate-600">Choose the option that applies to you. We will return you to this opportunity after authentication.</p></div>
                <Link href={contractorAuthHref("login", opportunityPath)} className="btn-primary w-full justify-center"><LogIn size={17} /> Registered contractor — sign in</Link>
                <Link href={contractorAuthHref("register", opportunityPath)} className="btn-secondary w-full justify-center"><UserPlus size={17} /> New contractor — create account</Link>
                <p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-uch-green" /> Secure sign-in and approved company verification are required before an application can be created.</p>
              </div>
            ) : availability === "scheduled" ? <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-center text-sm font-medium text-amber-950">Submissions open {formatPortalDate(tender.opens_at)}</div> : <div className="mt-6 rounded-lg bg-slate-100 p-3 text-center text-sm font-medium text-slate-600">Submissions are closed</div>}
          </div>
          <div className="glass-card p-6"><ShieldCheck className="text-uch-green" /><h2 className="mt-3 font-bold text-slate-950">Controlled submission</h2><p className="mt-2 text-sm leading-6 text-slate-600">Only verified contractors can submit. Final bids are time-stamped, locked after submission, and issued a receipt number.</p></div>
        </aside>
      </div>
    </main>
    <Footer />
  </>;
}
