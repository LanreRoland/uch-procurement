import AdminShell from "@/components/AdminShell";
import RequirementBuilder from "@/components/RequirementBuilder";
import { requireAdmin } from "@/lib/cms/auth";
import { createTenderAction } from "@/app/admin/tenders/actions";

export default async function NewTenderPage() {
  const admin = await requireAdmin();
  return <AdminShell username={admin.username}>
    <div className="mb-8 max-w-3xl"><p className="eyebrow">Tender management</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">Create procurement opportunity</h1><p className="mt-2 text-sm leading-6 text-slate-600">Define the opportunity, submission deadline, and the exact checklist contractors must complete.</p></div>
    <form action={createTenderAction} className="glass-card max-w-5xl space-y-8 p-6 sm:p-8">
      <section><h2 className="text-lg font-bold text-slate-900">Opportunity details</h2><div className="mt-5 grid gap-5 md:grid-cols-2">
        <Field label="Reference number" name="reference_no" placeholder="UCH/PROC/2026/001" />
        <Field label="Category" name="category" placeholder="Medical equipment" />
        <div className="md:col-span-2"><Field label="Tender title" name="title" placeholder="Supply and installation of diagnostic equipment" /></div>
        <Field label="Department" name="department" defaultValue="Procurement Department" />
        <Field label="Contact email" name="contact_email" type="email" placeholder="procurement@uch-ibadan.org.ng" required={false} />
        <Field label="Opening date and time (Lagos time)" name="opens_at" type="datetime-local" />
        <Field label="Submission deadline (Lagos time)" name="deadline" type="datetime-local" />
        <div className="md:col-span-2"><label className="form-label" htmlFor="summary">Short summary</label><textarea id="summary" name="summary" required rows={3} className="form-input" placeholder="A concise summary shown on the opportunity listing." /></div>
        <div className="md:col-span-2"><label className="form-label" htmlFor="description">Full description and instructions</label><textarea id="description" name="description" required rows={7} className="form-input" placeholder="Scope, eligibility, submission instructions, and evaluation information." /></div>
      </div></section>
      <section className="border-t border-slate-200 pt-8"><h2 className="text-lg font-bold text-slate-900">Submission checklist</h2><p className="mb-5 mt-1 text-sm text-slate-600">Each item becomes a separate upload row in the contractor bid workspace.</p><RequirementBuilder /></section>
      <div className="flex flex-col gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between"><label className="flex items-center gap-3 text-sm font-medium text-slate-700"><input type="checkbox" name="publish" className="h-4 w-4 accent-uch-green" /> Publish immediately</label><button className="btn-primary" type="submit">Create opportunity</button></div>
    </form>
  </AdminShell>;
}

function Field({ label, name, type = "text", placeholder, defaultValue, required = true }: { label: string; name: string; type?: string; placeholder?: string; defaultValue?: string; required?: boolean }) {
  return <div><label className="form-label" htmlFor={name}>{label}</label><input id={name} name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue} className="form-input" /></div>;
}
