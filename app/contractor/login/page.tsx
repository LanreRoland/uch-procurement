import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import ContractorAuthForm from "@/components/ContractorAuthForm";

export default function ContractorLoginPage() {
  return <AuthShell title="Contractor sign in" subtitle="Access your company registration and verification status."><ContractorAuthForm mode="login" /></AuthShell>;
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="mx-auto max-w-md">
        <Link href="/" className="mb-7 inline-block text-sm font-semibold text-uch-green hover:underline">← Back to public portal</Link>
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
          <div className="bg-uch-green px-8 py-7 text-white"><ShieldCheck className="mb-3 text-uch-gold" /><h1 className="font-display text-2xl font-bold">{title}</h1><p className="mt-1 text-sm text-white/70">{subtitle}</p></div>
          <div className="p-8">{children}</div>
        </div>
      </div>
    </main>
  );
}
