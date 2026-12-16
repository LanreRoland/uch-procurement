import Link from "next/link";
import { BriefcaseBusiness, FileText, Home, LogOut, Users } from "lucide-react";

export default function AdminShell({ username, children }: { username: string; children: React.ReactNode }) {
  return (
    <div className="portal-shell min-h-screen">
      <header className="portal-topbar text-white">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3"><Link href="/admin" className="font-display text-sm font-bold">UCH Procurement</Link><span className="text-white/40">|</span><span className="text-xs uppercase tracking-widest text-white/60">Admin</span></div>
          <nav className="flex items-center gap-1 text-xs">
            <Link href="/" className="flex items-center gap-1.5 rounded px-3 py-2 text-white/75 hover:bg-white/10 hover:text-white"><Home size={14} /> Home</Link>
            <Link href="/admin/notices" className="flex items-center gap-1.5 rounded px-3 py-2 text-white/75 hover:bg-white/10 hover:text-white"><FileText size={14} /> Notices</Link>
            <Link href="/admin/tenders" className="flex items-center gap-1.5 rounded px-3 py-2 text-white/75 hover:bg-white/10 hover:text-white"><BriefcaseBusiness size={14} /> Tenders</Link>
            <Link href="/admin/contractors" className="flex items-center gap-1.5 rounded px-3 py-2 text-white/75 hover:bg-white/10 hover:text-white"><Users size={14} /> Contractors</Link>
          </nav>
          <div className="flex items-center gap-4"><span className="hidden text-xs text-white/60 sm:block">{username}</span><form action="/admin/logout" method="post"><button type="submit" className="flex items-center gap-1.5 text-xs text-white/70 hover:text-white"><LogOut size={14} /> Sign out</button></form></div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
