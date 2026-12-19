import Link from "next/link";
import { BriefcaseBusiness, FileText, Home, LogOut, Users } from "lucide-react";
import UCHLogo from "@/components/UCHLogo";
import AdminBreadcrumbs from "@/components/AdminBreadcrumbs";

export default function AdminShell({ username, children }: { username: string; children: React.ReactNode }) {
  return (
    <div className="portal-shell min-h-screen">
      <header className="portal-topbar text-white">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <div className="brand-hover flex items-center gap-3"><UCHLogo href="/admin" className="h-10" /><span className="text-white/40">|</span><span className="text-xs uppercase tracking-widest text-white/60">Admin</span></div>
          <nav className="flex items-center gap-1 text-xs">
            <Link href="/" className="home-link-dark"><Home size={14} aria-hidden="true" /> Home</Link>
            <Link href="/admin/notices" className="admin-nav-link"><FileText size={14} /> Notices</Link>
            <Link href="/admin/tenders" className="admin-nav-link"><BriefcaseBusiness size={14} /> Tenders</Link>
            <Link href="/admin/contractors" className="admin-nav-link"><Users size={14} /> Contractors</Link>
          </nav>
          <div className="flex items-center gap-4"><span className="hidden text-xs text-white/60 sm:block">{username}</span><form action="/admin/logout" method="post"><button type="submit" className="admin-nav-link text-xs"><LogOut size={14} /> Sign out</button></form></div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"><AdminBreadcrumbs />{children}</main>
    </div>
  );
}
