import Link from "next/link";
import { Home, ShieldCheck } from "lucide-react";
import ContractorAuthForm from "@/components/ContractorAuthForm";
import UCHLogo from "@/components/UCHLogo";

export default function ContractorLoginPage() {
  return <AuthShell><ContractorAuthForm mode="login" /></AuthShell>;
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return <main className="portal-shell min-h-screen px-4 py-12"><div className="mx-auto max-w-md"><Link href="/" className="home-link-light mb-7"><Home size={16} aria-hidden="true" /> Home page</Link><div className="glass-card overflow-hidden shadow-xl"><div className="page-hero px-8 py-7 text-white"><UCHLogo className="h-14" priority /><ShieldCheck className="mb-3 mt-5 text-uch-gold" /><h1 className="font-display text-2xl font-bold">Contractor sign in</h1><p className="mt-1 text-sm text-white/80">Access company verification, bids, receipts, and review feedback.</p></div><div className="p-8">{children}</div></div></div></main>;
}
