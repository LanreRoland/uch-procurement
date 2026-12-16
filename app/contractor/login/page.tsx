import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import ContractorAuthForm from "@/components/ContractorAuthForm";

export default function ContractorLoginPage() {
  return <AuthShell><ContractorAuthForm mode="login" /></AuthShell>;
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return <main className="portal-shell min-h-screen px-4 py-12"><div className="mx-auto max-w-md"><Link href="/" className="mb-7 inline-block text-sm font-semibold text-uch-green hover:underline">Back to public portal</Link><div className="glass-card overflow-hidden shadow-xl"><div className="page-hero px-8 py-7 text-white"><ShieldCheck className="mb-3 text-uch-gold" /><h1 className="font-display text-2xl font-bold">Contractor sign in</h1><p className="mt-1 text-sm text-white/80">Access company verification, bids, receipts, and review feedback.</p></div><div className="p-8">{children}</div></div></div></main>;
}
