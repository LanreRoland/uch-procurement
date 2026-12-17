import Link from "next/link";
import { format } from "date-fns";
import { ArrowRight, CalendarClock, CircleCheck, CircleX, Download, FileText } from "lucide-react";

export type NoticeType = "tender" | "notice" | "award" | "advert";

export interface Notice {
  id: string;
  title: string;
  type: NoticeType;
  summary: string;
  created_at: string;
  deadline?: string | null;
  ref_no?: string | null;
}

const typeLabel: Record<NoticeType, string> = {
  tender: "Tender Notice",
  notice: "General Notice",
  award: "Contract Award",
  advert: "Advert",
};

const typeStyle: Record<NoticeType, { badge: string; accent: string }> = {
  tender: { badge: "bg-blue-100 text-blue-800 ring-blue-200", accent: "bg-blue-600" },
  notice: { badge: "bg-emerald-100 text-emerald-800 ring-emerald-200", accent: "bg-emerald-600" },
  award: { badge: "bg-amber-100 text-amber-900 ring-amber-200", accent: "bg-amber-500" },
  advert: { badge: "bg-purple-100 text-purple-800 ring-purple-200", accent: "bg-purple-600" },
};

export default function NoticeCard({ notice }: { notice: Notice }) {
  const deadline = notice.deadline ? new Date(notice.deadline) : null;
  const deadlineEnd = notice.deadline ? new Date(`${notice.deadline.slice(0, 10)}T23:59:59+01:00`) : null;
  // The public status intentionally reflects the time of this server render.
  // eslint-disable-next-line react-hooks/purity
  const isClosed = Boolean(deadlineEnd && deadlineEnd.getTime() < Date.now());
  const style = typeStyle[notice.type];

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`h-1.5 w-full ${style.accent}`} />
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ring-1 ${style.badge}`}>{typeLabel[notice.type]}</span>
          {notice.ref_no && <span className="shrink-0 font-mono text-xs text-slate-400">{notice.ref_no}</span>}
        </div>
        <Link href={`/notices/${notice.id}`} className="mt-5 block">
          <h3 className="line-clamp-2 font-display text-xl font-bold leading-snug text-slate-950 transition-colors group-hover:text-uch-green">{notice.title}</h3>
          <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{notice.summary}</p>
        </Link>

        <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs">
          <span className="flex items-center gap-2 text-slate-500"><FileText size={14} /> Published {format(new Date(notice.created_at), "d MMM yyyy")}</span>
          {deadline ? (
            <span className={`flex items-center gap-2 rounded-lg px-3 py-2 font-bold ${isClosed ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
              {isClosed ? <CircleX size={15} /> : <CircleCheck size={15} />}
              {isClosed ? "Closed" : "Open"} · {deadline.toLocaleDateString("en-NG")}
            </span>
          ) : (
            <span className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 font-semibold text-blue-700"><CalendarClock size={15} /> No submission deadline</span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <Link href={`/notices/${notice.id}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-uch-green hover:underline">Read notice <ArrowRight size={15} /></Link>
          <Link href={`/notices/${notice.id}/export`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-uch-green/30 hover:bg-uch-green-light hover:text-uch-green" title="Download notice as PDF"><Download size={14} /> PDF</Link>
        </div>
      </div>
    </article>
  );
}
