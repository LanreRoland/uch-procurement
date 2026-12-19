"use client";

import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";

export default function WelcomeBanner({ name, message }: { name: string; message: string }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("welcome");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  if (!visible) return null;

  return (
    <div role="status" className="welcome-banner group relative mb-7 overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-uch-green via-emerald-800 to-uch-green px-5 py-4 text-white shadow-lg sm:px-6">
      <div className="pointer-events-none absolute -right-8 -top-16 h-36 w-36 rounded-full border-[24px] border-white/5 transition duration-500 group-hover:scale-110" />
      <div className="relative flex items-start gap-4 pr-8">
        <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-uch-gold text-white shadow-md">
          <Sparkles size={20} aria-hidden="true" />
        </span>
        <div>
          <p className="font-display text-xl font-bold">Welcome back, {name}.</p>
          <p className="mt-1 text-sm leading-6 text-white/80">{message}</p>
        </div>
      </div>
      <button type="button" onClick={() => setVisible(false)} className="absolute right-3 top-3 rounded-lg p-2 text-white/60 transition hover:bg-white/10 hover:text-white" aria-label="Dismiss welcome message">
        <X size={17} />
      </button>
    </div>
  );
}
