import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import NoticeCard from "@/components/NoticeCard";
import { FileText } from "lucide-react";
import type { NoticeType } from "@/components/NoticeCard";
import { listPublishedNotices } from "@/lib/cms/notices";
import { hasDatabaseConfig } from "@/lib/cms/db";
import type { Notice } from "@/lib/cms/types";

const typeLabels: Record<string, string> = {
  tender: "Tender Notices",
  notice: "General Notices",
  award: "Contract Awards",
  advert: "Adverts",
};

interface SearchParams {
  type?: string;
}

export default async function NoticesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const typeFilter = params.type as NoticeType | undefined;
  const validType = typeFilter && Object.keys(typeLabels).includes(typeFilter) ? typeFilter : undefined;

  let notices: Notice[] = [];
  let hasError = false;

  try {
    notices = hasDatabaseConfig()
      ? await listPublishedNotices({ type: validType, limit: 50 })
      : [];
  } catch (err) {
    console.error("Error fetching notices:", err);
    hasError = true;
  }

  const activeLabel = validType ? typeLabels[validType] : "All Notices";

  const tabs = [
    { label: "All", href: "/notices" },
    { label: "Tenders", href: "/notices?type=tender" },
    { label: "Awards", href: "/notices?type=award" },
    { label: "Notices", href: "/notices?type=notice" },
    { label: "Adverts", href: "/notices?type=advert" },
  ];

  return (
    <>
      <Navbar />
      <div className="page-hero border-b border-emerald-950/20 text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-amber-300">Official publication desk</p>
          <h1 className="font-display text-4xl font-bold">{activeLabel}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">Public procurement notices, tender announcements, contract awards, and official adverts from University College Hospital, Ibadan.</p>
        </div>
      </div>

      <div className="sticky top-16 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-3 sm:px-6 lg:px-8">
          {tabs.map((tab) => {
            const isActive = tab.href === "/notices" ? !validType : tab.href.includes(validType ?? "___");
            return (
              <a
                key={tab.href}
                href={tab.href}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-uch-green text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-uch-green-light hover:text-uch-green"
                }`}
              >
                {tab.label}
              </a>
            );
          })}
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {hasError ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-red-800">
            <p className="font-semibold">Error loading notices</p>
            <p className="text-sm mt-1">Please try again shortly. If the problem continues, contact the Procurement Department.</p>
          </div>
        ) : notices && notices.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {notices.map((notice) => (
              <NoticeCard key={notice.id} notice={notice} />
            ))}
          </div>
        ) : (
          <div className="text-center py-24 text-gray-400">
            <FileText size={48} className="mx-auto mb-4 opacity-25" />
            <p className="text-lg font-medium">No notices found.</p>
            <p className="text-sm mt-1">Check back later for updates.</p>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
