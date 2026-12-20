"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Loader2, LockKeyhole, MessageCircle, Send } from "lucide-react";
import type { MessageActionState } from "@/app/messages/actions";

export interface BidMessage {
  id: string;
  sender_type: "contractor" | "administrator";
  sender_id: string;
  body: string;
  created_at: string;
}

type MessageAction = (state: MessageActionState, formData: FormData) => Promise<MessageActionState>;

export default function BidMessageCentre({ bidId, role, messages, contractorName, sendAction, markReadAction }: {
  bidId: string;
  role: "contractor" | "administrator";
  messages: BidMessage[];
  contractorName: string;
  sendAction: MessageAction;
  markReadAction: (bidId: string) => Promise<void>;
}) {
  const [state, formAction] = useActionState(sendAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const latestMessageId = messages.at(-1)?.id || "empty";

  useEffect(() => {
    void markReadAction(bidId).catch(() => undefined);
  }, [bidId, latestMessageId, markReadAction]);

  useEffect(() => {
    if (state.sent) formRef.current?.reset();
  }, [state.sent]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [latestMessageId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [router]);

  return <section id="messages" className="glass-card mt-8 overflow-hidden scroll-mt-8">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-5 py-4 sm:px-6">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-uch-green-light p-2.5 text-uch-green"><MessageCircle size={21} /></span><div><h2 className="font-display text-xl font-bold text-slate-950">Procurement messages</h2><p className="text-xs text-slate-500">Private conversation linked to this bid</p></div></div>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600"><LockKeyhole size={13} /> Secure and auditable</span>
    </div>

    <div className="max-h-[460px] min-h-64 space-y-4 overflow-y-auto bg-slate-50/80 p-4 sm:p-6" aria-live="polite">
      {messages.length ? messages.map((message) => {
        const mine = role === message.sender_type;
        const sender = mine ? "You" : message.sender_type === "administrator" ? "UCH Procurement" : contractorName;
        return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
          <div className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[72%] ${mine ? "rounded-br-md bg-uch-green text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}>
            <div className={`mb-1 flex flex-wrap items-center gap-x-2 text-[10px] font-bold uppercase tracking-wider ${mine ? "text-white/65" : "text-slate-400"}`}><span>{sender}</span><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}</time></div>
            <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>
          </div>
        </div>;
      }) : <div className="flex min-h-52 flex-col items-center justify-center text-center text-slate-400"><MessageCircle size={34} /><p className="mt-3 text-sm font-semibold text-slate-600">No messages yet</p><p className="mt-1 max-w-sm text-xs leading-5">Start a secure conversation about this bid. Do not send passwords or banking credentials.</p></div>}
      <div ref={endRef} />
    </div>

    <form ref={formRef} action={formAction} className="border-t border-slate-200 bg-white p-4 sm:p-5">
      <input type="hidden" name="bid_id" value={bidId} />
      <label htmlFor={`message-${role}-${bidId}`} className="sr-only">Write a procurement message</label>
      <textarea id={`message-${role}-${bidId}`} name="message" required maxLength={2000} rows={3} className="form-input resize-none" placeholder={role === "administrator" ? "Write a secure message to the contractor…" : "Write a secure message to UCH Procurement…"} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div>{state.error ? <p role="alert" className="text-xs font-semibold text-red-700">{state.error}</p> : <p className="text-[11px] text-slate-500">Maximum 2,000 characters · refreshes every 15 seconds</p>}</div><SubmitMessageButton /></div>
    </form>
  </section>;
}

function SubmitMessageButton() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-60">{pending ? <><Loader2 size={16} className="animate-spin" /> Sending…</> : <><Send size={16} /> Send message</>}</button>;
}
