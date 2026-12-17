import Link from "next/link";
import { Home, KeyRound } from "lucide-react";
import { PasswordResetRequestForm } from "@/components/PasswordRecoveryForms";
import UCHLogo from "@/components/UCHLogo";

export default function ForgotPasswordPage() {
  return <main className="portal-shell min-h-screen px-4 py-12"><div className="mx-auto max-w-md"><Link href="/" className="home-link-light mb-7"><Home size={16} aria-hidden="true" /> Home page</Link><div className="glass-card overflow-hidden shadow-xl"><div className="page-hero px-8 py-7 text-white"><UCHLogo className="h-14" priority /><KeyRound className="mb-3 mt-5 text-uch-gold" /><h1 className="font-display text-2xl font-bold">Reset contractor password</h1><p className="mt-1 text-sm text-white/80">We will send a secure 30-minute reset link to the account email.</p></div><div className="p-8"><PasswordResetRequestForm /></div></div></div></main>;
}
