"use client";

import { useState } from "react";
import { changeTenderStatusAction } from "@/app/admin/tenders/actions";

const statuses = {
  open: { label: "Open", select: "border-emerald-300 bg-emerald-50 text-emerald-800", dot: "bg-emerald-500", option: "#047857" },
  closed: { label: "Closed", select: "border-red-300 bg-red-50 text-red-800", dot: "bg-red-500", option: "#b91c1c" },
  awarded: { label: "Awarded", select: "border-amber-300 bg-amber-50 text-amber-900", dot: "bg-amber-500", option: "#92400e" },
  cancelled: { label: "Cancelled", select: "border-purple-300 bg-purple-50 text-purple-800", dot: "bg-purple-500", option: "#6b21a8" },
} as const;

type Status = keyof typeof statuses;

export default function TenderStatusControl({ tenderId, initialStatus }: { tenderId: string; initialStatus: Status }) {
  const [status, setStatus] = useState<Status>(initialStatus);
  const view = statuses[status];
  return <form action={changeTenderStatusAction} className="flex flex-wrap gap-2">
    <input type="hidden" name="tender_id" value={tenderId} />
    <label className="sr-only" htmlFor={`status-${tenderId}`}>Change opportunity status</label>
    <div className="relative">
      <span aria-hidden="true" className={`pointer-events-none absolute left-3 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ${view.dot}`} />
      <select id={`status-${tenderId}`} name="status" value={status} onChange={(event) => setStatus(event.target.value as Status)} className={`min-w-40 rounded-xl border py-2.5 pl-8 pr-9 text-sm font-bold outline-none transition focus:ring-4 focus:ring-uch-green/10 ${view.select}`}>
        {(Object.entries(statuses) as Array<[Status, (typeof statuses)[Status]]>).map(([value, option]) => <option key={value} value={value} style={{ color: option.option }}>{option.label}</option>)}
      </select>
    </div>
    <button className="btn-secondary" type="submit">Update status</button>
  </form>;
}
