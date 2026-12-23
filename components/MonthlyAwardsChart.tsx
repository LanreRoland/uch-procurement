interface MonthlyAward {
  month_key: string;
  month_label: string;
  award_count: number;
  awards: Array<{ contractor_name: string; tender_title: string; awarded_at: string }>;
}

const awardDate = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" });

export default function MonthlyAwardsChart({ data }: { data: MonthlyAward[] }) {
  const maximum = Math.max(1, ...data.map((month) => month.award_count));
  const total = data.reduce((sum, month) => sum + month.award_count, 0);

  return <section className="glass-card mt-8 overflow-hidden">
    <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="eyebrow">Award activity</p><h2 className="mt-1 font-display text-xl font-bold text-slate-950">Contracts awarded monthly</h2><p className="mt-1 text-sm text-slate-500">Approved final Financial Proposals during the latest 12 months</p></div>
      <p className="text-sm font-semibold text-slate-600"><span className="text-2xl font-bold text-uch-green">{total}</span> total awards</p>
    </div>
    <div className="overflow-x-auto px-5 pb-5 pt-7">
      <div className="grid h-64 min-w-[720px] grid-cols-12 items-end gap-3" role="img" aria-label={`Monthly contracts awarded over the latest 12 months. ${data.map((month) => `${month.month_label}: ${month.award_count}`).join(", ")}.`}>
        {data.map((month) => <div key={month.month_key} className="flex h-full min-w-0 flex-col justify-end text-center">
          <span className="mb-2 text-xs font-bold tabular-nums text-slate-700">{month.award_count}</span>
          <div className="group relative flex h-44 items-end justify-center" tabIndex={0} title={month.awards.length ? month.awards.map((award) => `${award.contractor_name} — ${awardDate.format(new Date(award.awarded_at))}`).join("\n") : `No awards in ${month.month_label}`} aria-label={month.awards.length ? `${month.month_label}: ${month.awards.map((award) => `${award.contractor_name}, awarded ${awardDate.format(new Date(award.awarded_at))}`).join("; ")}` : `${month.month_label}: no awards`}>
            <div className="monthly-award-bar w-full max-w-12 rounded-t-lg" style={{ height: `${month.award_count === 0 ? 3 : Math.max(12, (month.award_count / maximum) * 100)}%` }} />
            <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 hidden w-64 -translate-x-1/2 rounded-xl bg-slate-950 p-3 text-left text-white shadow-2xl group-hover:block group-focus:block">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">{month.month_label}</p>
              {month.awards.length ? <div className="mt-2 space-y-2">{month.awards.map((award, index) => <div key={`${award.contractor_name}-${award.awarded_at}-${index}`} className="border-t border-white/10 pt-2 first:border-0 first:pt-0"><p className="text-sm font-bold">{award.contractor_name}</p><p className="mt-0.5 line-clamp-1 text-xs text-white/70">{award.tender_title}</p><p className="mt-0.5 text-xs text-amber-200">Awarded {awardDate.format(new Date(award.awarded_at))}</p></div>)}</div> : <p className="mt-2 text-xs text-white/70">No contracts awarded.</p>}
            </div>
          </div>
          <span className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{month.month_label}</span>
        </div>)}
      </div>
    </div>
  </section>;
}
