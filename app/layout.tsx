import type { Metadata } from "next";
import Script from "next/script";
import { GlobalThemeToggle } from "@/components/ThemeToggle";
import WatermarkVideo from "@/components/WatermarkVideo";
import "./globals.css";

export const metadata: Metadata = {
  title: "UCH Procurement | University College Hospital, Ibadan",
  description:
    "Official Procurement portal of University College Hospital (UCH), Ibadan. Tenders, contract awards, and procurement notices.",
  keywords: ["UCH", "procurement", "tender", "University College Hospital", "Ibadan", "Nigeria"],
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/uch-logo-transparent.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <WatermarkVideo />
        <div className="site-content">{children}</div>
        <GlobalThemeToggle />
      </body>
      <Script id="uch-theme-bootstrap" strategy="beforeInteractive">{`try{var saved=localStorage.getItem('uch-theme');var dark=saved?saved==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',dark)}catch(e){}`}</Script>
    </html>
  );
}
