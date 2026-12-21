"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, FileCheck2, Loader2, Save, Send } from "lucide-react";
import { saveRegistrationAction, submitRegistrationAction } from "@/app/contractor/actions";
import type { ContractorDocument, ContractorProfile } from "@/lib/contractors/types";
import SecureDocumentPreview from "@/components/SecureDocumentPreview";

export default function ContractorRegistrationForm({
  profile,
  document,
  accountEmail,
}: {
  profile: ContractorProfile | null;
  document: ContractorDocument | null;
  accountEmail: string;
}) {
  const [saveState, saveAction, saving] = useActionState(saveRegistrationAction, null);
  const [submitState, submitAction, submitting] = useActionState(submitRegistrationAction, null);
  const editable = !profile || profile.status === "draft" || profile.status === "correction_required";

  if (!editable) return null;

  return (
    <div className="space-y-6">
      {profile?.status === "correction_required" && profile.review_reason && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5">
          <p className="font-semibold text-amber-900">Corrections requested</p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-amber-800">{profile.review_reason}</p>
        </div>
      )}

      <form action={saveAction} className="card space-y-6 p-6 sm:p-8" encType="multipart/form-data">
        <div>
          <h2 className="font-display text-xl font-bold text-gray-900">Company registration</h2>
          <p className="mt-1 text-sm text-gray-500">Save a draft at any time. All fields are required before submission.</p>
        </div>
        {saveState?.error && <Message type="error">{saveState.error}</Message>}
        {saveState?.success && <Message type="success">{saveState.success}</Message>}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Registered company name" name="company_name" defaultValue={profile?.company_name} minLength={2} maxLength={200} />
          <div><Field label="CAC registration number" name="cac_number" defaultValue={profile?.cac_number} minLength={3} maxLength={50} placeholder="e.g. RC1234567" /><p className="mt-1 text-xs text-gray-500">Each contractor must use a different CAC number. Spaces, slashes, and hyphens do not create a different number.</p></div>
          <Field label="Authorized contact name" name="contact_name" defaultValue={profile?.contact_name} minLength={2} maxLength={150} autoComplete="name" />
          <Field label="Contact email" name="contact_email" type="email" defaultValue={profile?.contact_email || accountEmail} maxLength={254} autoComplete="email" />
          <Field label="Contact phone" name="contact_phone" type="tel" defaultValue={profile?.contact_phone} minLength={7} maxLength={24} autoComplete="tel" />
          <div className="sm:col-span-2">
            <label htmlFor="registered_address" className="form-label">Registered company address</label>
            <textarea id="registered_address" name="registered_address" required minLength={10} maxLength={500} rows={3} defaultValue={profile?.registered_address} autoComplete="street-address" className="form-input resize-y" />
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
          <label htmlFor="cac_document" className="form-label">CAC certificate or status report</label>
          <input id="cac_document" name="cac_document" type="file" required={!document} accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" className="block w-full text-sm text-gray-600 file:mr-4 file:rounded-md file:border-0 file:bg-uch-green file:px-4 file:py-2.5 file:font-semibold file:text-white hover:file:bg-uch-green-dark" />
          <p className="mt-2 text-xs leading-5 text-gray-500">Private PDF, JPEG, or PNG only; maximum 5 MB. The server verifies the file signature and stores it outside public access.</p>
          {document && (
            <><div className="mt-3 flex items-center gap-2 text-sm font-medium text-green-700"><FileCheck2 size={17} /> {document.original_name} ({(document.size_bytes / 1024).toFixed(1)} KB)</div><SecureDocumentPreview src="/contractor/document" mimeType={document.mime_type} fileName={document.original_name} /></>
          )}
        </div>

        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {saving ? "Saving securely..." : "Save registration draft"}
        </button>
      </form>

      <form action={submitAction} className="rounded-xl border border-uch-green/20 bg-uch-green-light p-6">
        {submitState?.error && <Message type="error">{submitState.error}</Message>}
        {submitState?.success && <Message type="success">{submitState.success}</Message>}
        <h2 className="font-display text-lg font-bold text-uch-green">Ready for review?</h2>
        <p className="mb-4 mt-1 text-sm leading-6 text-gray-600">Confirm that the company details and CAC document are accurate. Submission locks the registration until a reviewer makes a decision.</p>
        <button type="submit" disabled={submitting || !profile || !document} className="btn-gold disabled:cursor-not-allowed disabled:opacity-50">
          {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          {submitting ? "Submitting..." : "Submit for verification"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, name, type = "text", defaultValue, ...props }: {
  label: string; name: string; type?: string; defaultValue?: string; minLength?: number; maxLength?: number; placeholder?: string; autoComplete?: string;
}) {
  return <div><label htmlFor={name} className="form-label">{label}</label><input id={name} name={name} type={type} required defaultValue={defaultValue} className="form-input" {...props} /></div>;
}

function Message({ type, children }: { type: "error" | "success"; children: React.ReactNode }) {
  const error = type === "error";
  return (
    <div role={error ? "alert" : "status"} className={`mb-4 flex gap-2 rounded-lg border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-800"}`}>
      {error ? <AlertCircle size={17} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={17} className="mt-0.5 shrink-0" />} {children}
    </div>
  );
}
