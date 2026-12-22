import Link from "next/link";
import { Home, ShieldCheck } from "lucide-react";
import ContractorAuthForm from "@/components/ContractorAuthForm";
import UCHLogo from "@/components/UCHLogo";
import { safeContractorReturnPath } from "@/lib/contractors/redirect";

export default async function ContractorLoginPage({ searchParams }: { searchParams: Promise<{ returnTo?: string | string[] }> }) {
  const params = await searchParams;
  const returnTo = safeContractorReturnPath(Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo);
  return <AuthShell returnTo={returnTo}><ContractorAuthForm mode="login" returnTo={returnTo} /></AuthShell>;
}

function AuthShell({ children, returnTo }: { children: React.ReactNode; returnTo: string | null }) {
  return <main className="portal-shell min-h-screen px-4 py-12"><div className="mx-auto max-w-md"><Link href={returnTo || "/"} className="home-link-light mb-7"><Home size={16} aria-hidden="true" /> {returnTo ? "Back to opportunity" : "Home page"}</Link><div className="glass-card overflow-hidden shadow-xl"><div className="page-hero px-8 py-7 text-white"><UCHLogo className="h-14" priority /><ShieldCheck className="mb-3 mt-5 text-uch-gold" /><h1 className="font-display text-2xl font-bold">Contractor sign in</h1><p className="mt-1 text-sm text-white/80">{returnTo ? "Sign in securely to continue with this opportunity." : "Access company verification, bids, receipts, and review feedback."}</p></div><div className="p-8">{children}</div></div></div></main>;
}
