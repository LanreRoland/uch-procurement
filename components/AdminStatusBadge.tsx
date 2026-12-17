const tenderStyles: Record<string, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  open: "border-emerald-200 bg-emerald-100 text-emerald-800",
  closed: "border-red-200 bg-red-100 text-red-800",
  awarded: "border-amber-200 bg-amber-100 text-amber-900",
  cancelled: "border-purple-200 bg-purple-100 text-purple-800",
};

const bidStyles: Record<string, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  submitted: "border-blue-200 bg-blue-100 text-blue-800",
  under_review: "border-indigo-200 bg-indigo-100 text-indigo-800",
  clarification_required: "border-amber-200 bg-amber-100 text-amber-900",
  accepted: "border-emerald-200 bg-emerald-100 text-emerald-800",
  declined: "border-red-200 bg-red-100 text-red-800",
};

function Badge({ status, styles }: { status: string; styles: Record<string, string> }) {
  return <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${styles[status] || styles.draft}`}>{status.replaceAll("_", " ")}</span>;
}

export function TenderStatusBadge({ status }: { status: string }) {
  return <Badge status={status} styles={tenderStyles} />;
}

export function BidStatusBadge({ status }: { status: string }) {
  return <Badge status={status} styles={bidStyles} />;
}
