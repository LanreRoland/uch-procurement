"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, LayoutDashboard } from "lucide-react";

const labels: Record<string, string> = {
  notices: "Notices",
  tenders: "Opportunities",
  contractors: "Contractors",
  bids: "Bid reviews",
  messages: "Messages",
  new: "Create new",
  edit: "Edit",
  delete: "Delete",
  export: "Export",
  documents: "Documents",
  document: "Document",
};

function segmentLabel(segment: string, previous?: string) {
  if (labels[segment]) return labels[segment];
  if (previous === "notices") return "Notice details";
  if (previous === "tenders") return "Opportunity details";
  if (previous === "contractors") return "Contractor record";
  if (previous === "bids") return "Bid details";
  if (previous === "documents") return "Document review";
  return "Details";
}

export default function AdminBreadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean).slice(1);

  return (
    <nav aria-label="Breadcrumb" className="mb-6 overflow-x-auto pb-1">
      <ol className="flex min-w-max items-center gap-1 text-sm">
        <li>
          {segments.length === 0 ? (
            <span aria-current="page" className="inline-flex items-center gap-1.5 rounded-lg bg-uch-green-light px-2.5 py-1.5 font-bold text-uch-green"><LayoutDashboard size={15} aria-hidden="true" /> Dashboard</span>
          ) : (
            <Link href="/admin" className="group inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold text-slate-500 transition hover:bg-white/80 hover:text-uch-green hover:shadow-sm">
              <LayoutDashboard size={15} className="transition-transform group-hover:scale-110" aria-hidden="true" />
              Dashboard
            </Link>
          )}
        </li>
        {segments.map((segment, index) => {
          const href = `/admin/${segments.slice(0, index + 1).join("/")}`;
          const current = index === segments.length - 1;
          const label = segmentLabel(segment, segments[index - 1]);

          return (
            <li key={href} className="flex items-center gap-1">
              <ChevronRight size={14} className="text-slate-300" aria-hidden="true" />
              {current ? (
                <span aria-current="page" className="rounded-lg bg-uch-green-light px-2.5 py-1.5 font-bold text-uch-green">{label}</span>
              ) : (
                <Link href={href} className="rounded-lg px-2.5 py-1.5 font-semibold text-slate-500 transition hover:bg-white/80 hover:text-uch-green hover:shadow-sm">{label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
