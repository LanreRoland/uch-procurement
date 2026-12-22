"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { loginContractorAction, signUpContractorAction } from "@/app/contractor/actions";
import { contractorAuthHref } from "@/lib/contractors/redirect";

export default function ContractorAuthForm({ mode, returnTo }: { mode: "login" | "register"; returnTo?: string | null }) {
  const action = mode === "login" ? loginContractorAction : signUpContractorAction;
  const [state, formAction, pending] = useActionState(action, null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  return (
    <form action={formAction} className="space-y-5">
      {returnTo && <input type="hidden" name="return_to" value={returnTo} />}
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
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            required
            minLength={mode === "register" ? 12 : undefined}
            className="form-input pr-12"
          />
          <PasswordVisibilityButton
            visible={showPassword}
            onToggle={() => setShowPassword((value) => !value)}
            fieldLabel="password"
          />
        </div>
        {mode === "register" && (
          <p className="mt-1.5 text-xs leading-5 text-gray-500">Use 12 or more characters with uppercase, lowercase, a number, and a symbol. Longer passphrases are welcome.</p>
        )}
        {mode === "login" && <p className="mt-2 text-right text-sm"><Link href="/contractor/password/forgot" className="font-semibold text-uch-green hover:underline">Forgot password?</Link></p>}
      </div>
      {mode === "register" && (
        <div>
          <label htmlFor="confirm_password" className="form-label">Confirm password</label>
          <div className="relative">
            <input
              id="confirm_password"
              name="confirm_password"
              type={showConfirmation ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={12}
              className="form-input pr-12"
            />
            <PasswordVisibilityButton
              visible={showConfirmation}
              onToggle={() => setShowConfirmation((value) => !value)}
              fieldLabel="password confirmation"
            />
          </div>
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full justify-center py-3 disabled:cursor-not-allowed disabled:opacity-60">
        {pending ? <Loader2 size={17} className="animate-spin" /> : <LockKeyhole size={17} />}
        {pending ? "Please wait..." : mode === "login" ? "Sign in securely" : "Create contractor account"}
      </button>
      <p className="text-center text-sm text-gray-600">
        {mode === "login" ? "New contractor?" : "Already registered?"}{" "}
        <Link href={contractorAuthHref(mode === "login" ? "register" : "login", returnTo || "")} className="font-semibold text-uch-green hover:underline">
          {mode === "login" ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </form>
  );
}

function PasswordVisibilityButton({
  visible,
  onToggle,
  fieldLabel,
}: {
  visible: boolean;
  onToggle: () => void;
  fieldLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={`${visible ? "Hide" : "Show"} ${fieldLabel}`}
      aria-pressed={visible}
      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-gray-500 transition-colors hover:text-uch-green focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-uch-green"
    >
      {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
    </button>
  );
}
