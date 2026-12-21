"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BriefcaseBusiness, FileText, Home, LayoutDashboard, LogOut, MessageSquare, PanelLeftClose, PanelLeftOpen, Users } from "lucide-react";
import UCHLogo from "@/components/UCHLogo";
import ThemeToggle from "@/components/ThemeToggle";

const links = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/notices", label: "Notices", icon: FileText },
  { href: "/admin/tenders", label: "Tenders", icon: BriefcaseBusiness },
  { href: "/admin/messages", label: "Messages", icon: MessageSquare },
  { href: "/admin/contractors", label: "Contractors", icon: Users },
];

export default function AdminSidebar({ username, unreadMessages = 0 }: { username: string; unreadMessages?: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const [hovered, setHovered] = useState(false);
  const expanded = open || hovered;

  const toggle = () => setOpen((value) => !value);

  return <aside onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setHovered(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false); }} className={`sticky top-0 z-50 flex h-screen shrink-0 flex-col bg-uch-green-dark text-white shadow-xl transition-[width] duration-300 ${expanded ? "w-64" : "w-[72px]"}`}>
    <div className={`flex h-20 items-center border-b border-white/10 ${expanded ? "justify-between px-4" : "justify-center"}`}>
      <div className={`items-center gap-3 ${expanded ? "flex" : "hidden"}`}><UCHLogo href="/admin" className="h-11" /><div><p className="text-xs font-bold uppercase tracking-widest">UCH</p><p className="text-[10px] text-white/55">Procurement admin</p></div></div>
      {!expanded && <UCHLogo href="/admin" className="h-10" />}
    </div>

    <button type="button" onClick={toggle} className="mx-3 mt-4 flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white" aria-label={open ? "Collapse admin sidebar" : "Keep admin sidebar open"} title={open ? "Collapse sidebar" : "Keep sidebar open"}>
      {open ? <><PanelLeftClose size={18} /><span>Collapse menu</span></> : <><PanelLeftOpen size={19} />{expanded && <span>Keep menu open</span>}</>}
    </button>

    <nav className="mt-5 flex-1 space-y-1.5 px-3" aria-label="Admin navigation">
      {links.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return <Link key={href} href={href} title={!expanded ? label : undefined} className={`relative flex items-center rounded-xl px-3 py-3 text-sm font-semibold transition ${expanded ? "gap-3" : "justify-center"} ${active ? "bg-uch-gold text-slate-950 shadow-md" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
          <Icon size={19} className="shrink-0" />{expanded && <span>{label}</span>}{label === "Messages" && unreadMessages > 0 && <span className={`${expanded ? "ml-auto" : "absolute right-1 top-1"} rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white`}>{unreadMessages > 99 ? "99+" : unreadMessages}</span>}
        </Link>;
      })}
      <Link href="/" title={!expanded ? "Public website" : undefined} className={`flex items-center rounded-xl px-3 py-3 text-sm font-semibold text-white/70 transition hover:bg-white/10 hover:text-white ${expanded ? "gap-3" : "justify-center"}`}><Home size={19} />{expanded && <span>Public website</span>}</Link>
    </nav>

    <div className="border-t border-white/10 p-3">
      <ThemeToggle variant="sidebar" showLabel={expanded} />
      {expanded && <p className="mb-2 mt-3 truncate px-3 text-xs text-white/50">Signed in as <span className="font-bold text-white/80">{username}</span></p>}
      <form action="/admin/logout" method="post"><button type="submit" title={!expanded ? "Sign out" : undefined} className={`flex w-full items-center rounded-xl px-3 py-3 text-sm font-semibold text-white/70 transition hover:bg-red-500/15 hover:text-red-100 ${expanded ? "gap-3" : "justify-center"}`}><LogOut size={19} />{expanded && <span>Sign out</span>}</button></form>
    </div>
  </aside>;
}
