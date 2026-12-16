import Link from "next/link";
import { notFound } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import { updateTenderAction } from "@/app/admin/tenders/actions";
import { requireAdmin } from "@/lib/cms/auth";
import { getTender } from "@/lib/procurement";

function localDateTime(value: string) {
  const date = new Date(value);
  const lagos = new Date(date.toLocaleString("en-US", { timeZone: "Africa/Lagos" }));
  return new Date(lagos.getTime() - lagos.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default async function EditTenderPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const { tender } = await getTender(id, true);
  if (!tender) notFound();
  return <AdminShell username={admin.username}><Link href={`/admin/tenders/${id}`} className="text-sm font-semibold text-uch-green hover:underline">Tender overview</Link><div className="mb-8 mt-4"><p className="eyebrow">{tender.reference_no}</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">Edit opportunity</h1><p className="mt-1 text-base text-slate-600">Update the scope, instructions, dates, and contact information.</p></div><form action={updateTenderAction} className="glass-card max-w-5xl space-y-6 p-6 sm:p-8"><input type="hidden" name="tender_id" value={tender.id} /><div className="grid gap-5 md:grid-cols-2"><Field label="Tender title" name="title" value={tender.title} wide /><Field label="Category" name="category" value={tender.category} /><Field label="Department" name="department" value={tender.department} /><Field label="Contact email" name="contact_email" value={tender.contact_email || ""} type="email" required={false} /><Field label="Opening date and time (Lagos time)" name="opens_at" value={localDateTime(tender.opens_at)} type="datetime-local" /><Field label="Submission deadline (Lagos time)" name="deadline" value={localDateTime(tender.deadline)} type="datetime-local" /><div className="md:col-span-2"><label className="form-label" htmlFor="summary">Short summary</label><textarea id="summary" name="summary" rows={3} required defaultValue={tender.summary} className="form-input" /></div><div className="md:col-span-2"><label className="form-label" htmlFor="description">Full description and instructions</label><textarea id="description" name="description" rows={8} required defaultValue={tender.description} className="form-input" /></div></div><div className="flex justify-end border-t border-slate-200 pt-6"><button className="btn-primary">Save changes</button></div></form></AdminShell>;
}

function Field({ label, name, value, type = "text", required = true, wide = false }: { label: string; name: string; value: string; type?: string; required?: boolean; wide?: boolean }) {
  return <div className={wide ? "md:col-span-2" : ""}><label className="form-label" htmlFor={name}>{label}</label><input id={name} name={name} type={type} required={required} defaultValue={value} className="form-input" /></div>;
}
