const tenderStyles: Record<string, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  open: "border-emerald-200 bg-emerald-100 text-emerald-800",
  closed: "border-red-200 bg-red-100 text-red-800",
  awarded: "border-amber-200 bg-amber-100 text-amber-900",
  cancelled: "border-purple-200 bg-purple-100 text-purple-800",
};

const bidStyles: Record<string, string> = {
  document_draft: "border-slate-200 bg-slate-100 text-slate-700",
  documents_submitted: "border-blue-200 bg-blue-100 text-blue-800",
  documents_approved: "border-emerald-200 bg-emerald-100 text-emerald-800",
  documents_declined: "border-amber-200 bg-amber-100 text-amber-900",
  documents_barred: "border-red-200 bg-red-100 text-red-800",
  technical_draft: "border-indigo-200 bg-indigo-100 text-indigo-800",
  technical_submitted: "border-blue-200 bg-blue-100 text-blue-800",
  technical_approved: "border-emerald-200 bg-emerald-100 text-emerald-800",
  technical_declined: "border-amber-200 bg-amber-100 text-amber-900",
  financial_draft: "border-indigo-200 bg-indigo-100 text-indigo-800",
  financial_submitted: "border-blue-200 bg-blue-100 text-blue-800",
  financial_declined: "border-red-200 bg-red-100 text-red-800",
  awarded: "border-amber-300 bg-amber-100 text-amber-950",
};

const bidLabels: Record<string, string> = {
  document_draft: "documents in progress", documents_submitted: "documents under review",
  documents_approved: "prepare bid", documents_declined: "final document resubmission", documents_barred: "document application barred",
  technical_draft: "technical preparation", technical_submitted: "technical evaluation",
  technical_approved: "technical approved", technical_declined: "technical revision",
  financial_draft: "financial preparation", financial_submitted: "final financial evaluation",
  financial_declined: "financial declined", awarded: "awarded",
};

function Badge({ status, styles }: { status: string; styles: Record<string, string> }) {
  return <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${styles[status] || styles.draft}`}>{status.replaceAll("_", " ")}</span>;
}

export function TenderStatusBadge({ status }: { status: string }) {
  return <Badge status={status} styles={tenderStyles} />;
}

export function BidStatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${bidStyles[status] || bidStyles.document_draft}`}>{bidLabels[status] || status.replaceAll("_", " ")}</span>;
}
