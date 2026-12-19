"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, FilePlus2, Megaphone, PlusCircle } from "lucide-react";

export default function AdminCreateMenu() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div ref={menuRef} className="relative self-start">
      <button type="button" className="btn-primary min-w-36 justify-center" aria-expanded={open} aria-haspopup="menu" aria-controls="admin-create-menu" onClick={() => setOpen((value) => !value)}>
        <PlusCircle size={17} /> Create
        <ChevronDown size={16} className={`ml-1 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id="admin-create-menu" role="menu" className="absolute right-0 z-30 mt-2 w-64 origin-top-right overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-[0_18px_45px_rgba(15,23,42,0.16)]">
          <Link href="/admin/tenders/new" role="menuitem" onClick={() => setOpen(false)} className="group flex items-start gap-3 rounded-lg px-3 py-3 transition hover:bg-uch-green-light focus:bg-uch-green-light">
            <span className="rounded-lg bg-emerald-100 p-2 text-uch-green transition group-hover:bg-uch-green group-hover:text-white"><FilePlus2 size={17} /></span>
            <span><span className="block text-sm font-bold text-slate-900">Create opportunity</span><span className="mt-0.5 block text-xs text-slate-500">Publish a new procurement tender</span></span>
          </Link>
          <Link href="/admin/notices/new" role="menuitem" onClick={() => setOpen(false)} className="group flex items-start gap-3 rounded-lg px-3 py-3 transition hover:bg-amber-50 focus:bg-amber-50">
            <span className="rounded-lg bg-amber-100 p-2 text-amber-800 transition group-hover:bg-uch-gold group-hover:text-white"><Megaphone size={17} /></span>
            <span><span className="block text-sm font-bold text-slate-900">Create notice</span><span className="mt-0.5 block text-xs text-slate-500">Publish a notice, award, or advert</span></span>
          </Link>
        </div>
      )}
    </div>
  );
}
