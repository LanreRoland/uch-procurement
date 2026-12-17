import Link from "next/link";
import { Home, KeyRound } from "lucide-react";
import { PasswordResetForm } from "@/components/PasswordRecoveryForms";
import UCHLogo from "@/components/UCHLogo";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return <main className="portal-shell min-h-screen px-4 py-12"><div className="mx-auto max-w-md"><Link href="/" className="home-link-light mb-7"><Home size={16} aria-hidden="true" /> Home page</Link><div className="glass-card overflow-hidden shadow-xl"><div className="page-hero px-8 py-7 text-white"><UCHLogo className="h-14" priority /><KeyRound className="mb-3 mt-5 text-uch-gold" /><h1 className="font-display text-2xl font-bold">Choose a new password</h1><p className="mt-1 text-sm text-white/80">The reset link can be used once before it expires.</p></div><div className="p-8">{token ? <PasswordResetForm token={token} /> : <div className="text-sm text-red-700">This reset link is invalid. Request a new link.</div>}</div></div></div></main>;
}
