"use client";

import { Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type ThemeToggleProps = {
  variant?: "floating" | "sidebar";
  showLabel?: boolean;
};

export default function ThemeToggle({ variant = "floating", showLabel = true }: ThemeToggleProps) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setDark(document.documentElement.classList.contains("dark")));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const toggleTheme = () => {
    const nextDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextDark);
    window.localStorage.setItem("uch-theme", nextDark ? "dark" : "light");
    setDark(nextDark);
  };

  return <button type="button" onClick={toggleTheme} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={dark} className={`theme-toggle theme-toggle-${variant}`}>
    {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    {showLabel && <span>{dark ? "Light mode" : "Dark mode"}</span>}
  </button>;
}

export function GlobalThemeToggle() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") return null;
  return <ThemeToggle />;
}
