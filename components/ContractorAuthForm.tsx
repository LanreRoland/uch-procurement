"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2, LockKeyhole } from "lucide-react";
import { loginContractorAction, signUpContractorAction } from "@/app/contractor/actions";

export default function ContractorAuthForm({ mode }: { mode: "login" | "register" }) {
  const action = mode === "login" ? loginContractorAction : signUpContractorAction;
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && (
        <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={17} className="mt-0.5 shrink-0" /> {state.error}
        </div>
      )}
      {state?.success && (
        <div role="status" className="flex gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 size={17} className="mt-0.5 shrink-0" /> {state.success}
        </div>
      )}
      <div>
        <label htmlFor="email" className="form-label">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} className="form-input" />
      </div>
      <div>
        <label htmlFor="password" className="form-label">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          required
          minLength={mode === "register" ? 12 : undefined}
          maxLength={128}
          className="form-input"
        />
        {mode === "register" && (
          <p className="mt-1.5 text-xs leading-5 text-gray-500">At least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
        )}
      </div>
      {mode === "register" && (
        <div>
          <label htmlFor="confirm_password" className="form-label">Confirm password</label>
          <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} className="form-input" />
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full justify-center py-3 disabled:cursor-not-allowed disabled:opacity-60">
        {pending ? <Loader2 size={17} className="animate-spin" /> : <LockKeyhole size={17} />}
        {pending ? "Please wait..." : mode === "login" ? "Sign in securely" : "Create contractor account"}
      </button>
      <p className="text-center text-sm text-gray-600">
        {mode === "login" ? "New contractor?" : "Already registered?"}{" "}
        <Link href={mode === "login" ? "/contractor/register" : "/contractor/login"} className="font-semibold text-uch-green hover:underline">
          {mode === "login" ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </form>
  );
}
