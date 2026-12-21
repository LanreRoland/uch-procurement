"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Loader2, LockKeyhole, MessageCircle, Send, X } from "lucide-react";
import type { MessageActionState } from "@/app/messages/actions";

export interface BidMessage {
  id: string;
  sender_type: "contractor" | "administrator";
  sender_id: string;
  body: string;
  created_at: string;
  read_by_contractor_at: string | null;
  read_by_admin_at: string | null;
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
  const [open, setOpen] = useState(false);
  const [locallyReadIds, setLocallyReadIds] = useState<Set<string>>(() => new Set());
  const [state, formAction] = useActionState(sendAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const knownMessageIdsRef = useRef<Set<string> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const router = useRouter();
  const latestMessageId = messages.at(-1)?.id || "empty";
  const isIncomingUnread = useCallback((message: BidMessage) => message.sender_type !== role
    && (role === "contractor" ? !message.read_by_contractor_at : !message.read_by_admin_at), [role]);
  const incomingUnread = messages.filter((message) => isIncomingUnread(message) && !locallyReadIds.has(message.id));
  const serverUnreadIdsKey = messages.filter(isIncomingUnread).map((message) => message.id).join("|");

  const openChat = useCallback(() => {
    setLocallyReadIds((current) => {
      const next = new Set(current);
      messages.filter(isIncomingUnread).forEach((message) => next.add(message.id));
      return next;
    });
    setOpen(true);
  }, [isIncomingUnread, messages]);

  const playNotificationSound = useCallback(() => {
    const context = audioContextRef.current;
    if (!context || context.state !== "running") return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(740, now);
    oscillator.frequency.setValueAtTime(988, now + 0.11);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.31);
  }, []);

  useEffect(() => {
    const enableSound = () => {
      if (!audioContextRef.current) audioContextRef.current = new AudioContext();
      if (audioContextRef.current.state === "suspended") void audioContextRef.current.resume();
    };
    window.addEventListener("pointerdown", enableSound, { once: true });
    window.addEventListener("keydown", enableSound, { once: true });
    return () => {
      window.removeEventListener("pointerdown", enableSound);
      window.removeEventListener("keydown", enableSound);
    };
  }, []);

  useEffect(() => {
    const openFromHash = () => {
      if (window.location.hash === "#messages") openChat();
    };
    const timer = window.setTimeout(openFromHash, 0);
    window.addEventListener("hashchange", openFromHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, [openChat]);

  useEffect(() => {
    const knownMessageIds = knownMessageIdsRef.current;
    if (!knownMessageIds) {
      knownMessageIdsRef.current = new Set(messages.map((message) => message.id));
      return;
    }
    const newUnreadMessages = messages.filter((message) => !knownMessageIds.has(message.id) && isIncomingUnread(message));
    messages.forEach((message) => knownMessageIds.add(message.id));
    if (newUnreadMessages.length > 0) playNotificationSound();
    if (open && newUnreadMessages.length > 0) {
      setLocallyReadIds((current) => new Set([...current, ...newUnreadMessages.map((message) => message.id)]));
    }
  }, [isIncomingUnread, messages, open, playNotificationSound]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ block: "nearest" });
    if (!serverUnreadIdsKey) return;
    void markReadAction(bidId).then(() => router.refresh()).catch(() => undefined);
  }, [bidId, latestMessageId, markReadAction, open, router, serverUnreadIdsKey]);

  useEffect(() => {
    if (state.sent) formRef.current?.reset();
  }, [state.sent]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [router]);

  const close = () => {
    setOpen(false);
    if (window.location.hash === "#messages") window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  };

  return <>
    <button type="button" onClick={openChat} className={`fixed bottom-5 right-5 z-[70] inline-flex items-center gap-2 rounded-full bg-uch-green px-5 py-3.5 font-bold text-white shadow-[0_14px_40px_rgba(0,77,41,0.35)] transition hover:-translate-y-1 hover:bg-uch-green-dark hover:shadow-[0_18px_48px_rgba(0,77,41,0.45)] ${open ? "pointer-events-none scale-90 opacity-0" : "opacity-100"}`} aria-label={incomingUnread.length ? `Open procurement messages, ${incomingUnread.length} unread` : "Open procurement messages"} aria-controls="messages" aria-expanded={open}>
      <MessageCircle size={21} /><span>Messages</span>{incomingUnread.length > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px]" aria-live="polite">{incomingUnread.length > 99 ? "99+" : incomingUnread.length}</span>}
    </button>

    {open && <>
      <button type="button" className="fixed inset-0 z-[70] bg-slate-950/30 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none" onClick={close} aria-label="Close message drawer background" />
      <section id="messages" role="dialog" aria-modal="true" aria-label="Procurement messages" className="fixed inset-x-3 bottom-3 top-3 z-[80] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:inset-auto sm:bottom-20 sm:right-5 sm:h-[min(680px,calc(100vh-6rem))] sm:w-[430px]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3"><span className="rounded-xl bg-uch-green-light p-2 text-uch-green"><MessageCircle size={19} /></span><div className="min-w-0"><h2 className="truncate font-display text-lg font-bold text-slate-950">Procurement messages</h2><p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400"><LockKeyhole size={11} /> Private bid conversation</p></div></div>
          <button type="button" onClick={close} className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900" aria-label="Close procurement messages"><X size={19} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/80 p-4" aria-live="polite">
          {messages.length ? messages.map((message) => {
            const mine = role === message.sender_type;
            const sender = mine ? "You" : message.sender_type === "administrator" ? "UCH Procurement" : contractorName;
            return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 shadow-sm ${mine ? "rounded-br-md bg-uch-green text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}>
                <div className={`mb-1 flex flex-wrap items-center gap-x-2 text-[9px] font-bold uppercase tracking-wider ${mine ? "text-white/65" : "text-slate-400"}`}><span>{sender}</span><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}</time></div>
                <p className="whitespace-pre-wrap break-words text-sm leading-5">{message.body}</p>
              </div>
            </div>;
          }) : <div className="flex h-full min-h-52 flex-col items-center justify-center text-center text-slate-400"><MessageCircle size={32} /><p className="mt-3 text-sm font-semibold text-slate-600">No messages yet</p><p className="mt-1 max-w-xs text-xs leading-5">Start a secure conversation about this bid. Never send passwords or banking credentials.</p></div>}
          <div ref={endRef} />
        </div>

        <form ref={formRef} action={formAction} className="shrink-0 border-t border-slate-200 bg-white p-3.5">
          <input type="hidden" name="bid_id" value={bidId} />
          <label htmlFor={`message-${role}-${bidId}`} className="sr-only">Write a procurement message</label>
          <textarea id={`message-${role}-${bidId}`} name="message" required maxLength={2000} rows={2} className="form-input resize-none text-sm" placeholder={role === "administrator" ? "Message the contractor…" : "Message UCH Procurement…"} />
          <div className="mt-2.5 flex items-center justify-between gap-3"><div>{state.error ? <p role="alert" className="text-[11px] font-semibold text-red-700">{state.error}</p> : <p className="text-[10px] text-slate-400">Secure · refreshes automatically</p>}</div><SubmitMessageButton /></div>
        </form>
      </section>
    </>}
  </>;
}

function SubmitMessageButton() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg bg-uch-green px-4 py-2 text-xs font-bold text-white transition hover:bg-uch-green-dark disabled:cursor-not-allowed disabled:opacity-60">{pending ? <><Loader2 size={14} className="animate-spin" /> Sending…</> : <><Send size={14} /> Send</>}</button>;
}
