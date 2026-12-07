import { redirect } from "next/navigation";
import { CheckCircle2, Clock3, FileClock, LogOut, ShieldAlert, XCircle } from "lucide-react";
import ContractorRegistrationForm from "@/components/ContractorRegistrationForm";
import { logoutContractorAction } from "@/app/contractor/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ContractorAuditEvent, ContractorDocument, ContractorProfile } from "@/lib/contractors/types";

const statusView = {
  draft: { label: "Draft", description: "Complete your company profile and upload the CAC document.", icon: FileClock, color: "text-gray-700 bg-gray-100" },
  pending_review: { label: "Pending review", description: "Your registration is locked and awaiting procurement review.", icon: Clock3, color: "text-blue-800 bg-blue-100" },
  approved: { label: "Verified", description: "Your company is approved to participate in eligible procurement opportunities.", icon: CheckCircle2, color: "text-green-800 bg-green-100" },
  correction_required: { label: "Correction required", description: "Review the administrator's feedback, update the registration, and resubmit.", icon: ShieldAlert, color: "text-amber-900 bg-amber-100" },
  declined: { label: "Declined", description: "The registration did not meet the verification requirements.", icon: XCircle, color: "text-red-800 bg-red-100" },
} as const;

export default async function ContractorDashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/contractor/login");

  const [{ data: profile }, { data: document }, { data: events }] = await Promise.all([
    supabase.from("contractor_profiles").select("*").eq("user_id", user.id).maybeSingle<ContractorProfile>(),
    supabase.from("contractor_documents").select("*").eq("user_id", user.id).eq("document_type", "cac_certificate").maybeSingle<ContractorDocument>(),
    supabase.from("contractor_audit_events").select("id,event_type,actor_type,detail,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20).returns<ContractorAuditEvent[]>(),
  ]);

  const status = profile?.status ?? "draft";
  const view = statusView[status];
  const StatusIcon = view.icon;

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="border-b border-white/10 bg-uch-green text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div><p className="font-display font-bold">UCH Procurement</p><p className="text-[10px] uppercase tracking-[0.2em] text-white/60">Contractor portal</p></div>
          <form action={logoutContractorAction}><button className="flex items-center gap-2 text-sm text-white/75 hover:text-white"><LogOut size={16} /> Sign out</button></form>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-sm text-gray-500">Signed in as {user.email}</p><h1 className="mt-1 font-display text-3xl font-bold text-gray-900">Company verification</h1></div>
          <div className={`inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-sm font-semibold ${view.color}`}><StatusIcon size={17} /> {view.label}</div>
        </div>
        <div className="mb-7 rounded-xl border border-gray-200 bg-white p-5 shadow-sm"><p className="text-sm leading-6 text-gray-700">{view.description}</p></div>

        <ContractorRegistrationForm profile={profile ?? null} document={document ?? null} accountEmail={user.email || ""} />

        {profile && events && events.length > 0 && (
          <section className="card mt-7 p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-gray-900">Registration history</h2>
            <div className="mt-5 divide-y divide-gray-100">
              {events.map((event) => (
                <div key={event.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex justify-between gap-4"><p className="text-sm font-semibold text-gray-800">{eventLabel(event.event_type)}</p><time className="shrink-0 text-xs text-gray-400">{new Date(event.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}</time></div>
                  {event.detail && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">{event.detail}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function eventLabel(type: string) {
  return ({ registration_submitted: "Registration submitted", registration_approved: "Registration approved", correction_requested: "Corrections requested", registration_declined: "Registration declined" } as Record<string, string>)[type] || "Registration updated";
}
