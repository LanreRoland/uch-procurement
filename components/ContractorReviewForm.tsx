"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, XCircle } from "lucide-react";
import { reviewContractorAction } from "@/app/admin/contractors/actions";

export default function ContractorReviewForm({ userId }: { userId: string }) {
  const [decision, setDecision] = useState("correction_required");
  const [state, action, pending] = useActionState(reviewContractorAction, null);
  return (
    <form action={action} className="card space-y-5 p-6">
      <input type="hidden" name="user_id" value={userId} />
      <div><h2 className="font-display text-lg font-bold text-gray-900">Record verification decision</h2><p className="mt-1 text-sm text-gray-500">The contractor will see the decision and review note in their portal.</p></div>
      {state?.error && <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{state.error}</div>}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { value: "approved", label: "Approve", icon: CheckCircle2, selected: "border-green-500 bg-green-50 text-green-800" },
          { value: "correction_required", label: "Request correction", icon: RotateCcw, selected: "border-amber-500 bg-amber-50 text-amber-900" },
          { value: "declined", label: "Decline", icon: XCircle, selected: "border-red-500 bg-red-50 text-red-800" },
        ].map((option) => <label key={option.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-semibold ${decision === option.value ? option.selected : "border-gray-200 text-gray-600"}`}><input type="radio" name="decision" value={option.value} checked={decision === option.value} onChange={() => setDecision(option.value)} className="sr-only" /><option.icon size={17} />{option.label}</label>)}
      </div>
      <div><label htmlFor="reason" className="form-label">{decision === "approved" ? "Review note (optional)" : "Reason (required)"}</label><textarea id="reason" name="reason" required={decision !== "approved"} minLength={decision !== "approved" ? 10 : undefined} maxLength={1000} rows={5} className="form-input resize-y" placeholder={decision === "approved" ? "Optional internal verification note" : "Give specific, actionable feedback to the contractor"} /></div>
      <button type="submit" disabled={pending} className="btn-primary disabled:opacity-60">{pending && <Loader2 size={16} className="animate-spin" />}{pending ? "Recording decision..." : "Confirm decision"}</button>
    </form>
  );
}
