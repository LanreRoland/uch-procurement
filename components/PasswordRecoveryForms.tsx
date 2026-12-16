"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { requestPasswordResetAction, resetPasswordAction } from "@/app/contractor/password/actions";

export function PasswordResetRequestForm() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, null);
  return <form action={action} className="space-y-5">
    {state?.success && <Message success>{state.success}</Message>}
    <div><label className="form-label" htmlFor="email">Account email</label><input id="email" name="email" type="email" autoComplete="email" required className="form-input" /></div>
    <button className="btn-primary w-full justify-center" disabled={pending}>{pending && <Loader2 size={16} className="animate-spin" />}{pending ? "Sending..." : "Send reset link"}</button>
    <p className="text-center text-sm"><Link href="/contractor/login" className="font-semibold text-uch-green hover:underline">Return to sign in</Link></p>
  </form>;
}

export function PasswordResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  return <form action={action} className="space-y-5"><input type="hidden" name="token" value={token} />
    {state?.error && <Message>{state.error}</Message>}
    <div><label className="form-label" htmlFor="password">New password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required className="form-input" /><p className="mt-2 text-sm leading-5 text-slate-500">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</p></div>
    <div><label className="form-label" htmlFor="confirm_password">Confirm new password</label><input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" minLength={12} required className="form-input" /></div>
    <button className="btn-primary w-full justify-center" disabled={pending}>{pending && <Loader2 size={16} className="animate-spin" />}{pending ? "Resetting..." : "Set new password"}</button>
  </form>;
}

function Message({ success = false, children }: { success?: boolean; children: React.ReactNode }) {
  return <div role={success ? "status" : "alert"} className={`flex gap-2 rounded-lg border p-4 text-sm ${success ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800"}`}>{success ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}{children}</div>;
}
