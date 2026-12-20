import Link from "next/link";
import { MessageCircle, MessagesSquare } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { BidStatusBadge } from "@/components/AdminStatusBadge";
import { requireAdmin } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";

interface ConversationRow {
  bid_id: string;
  status: string;
  company_name: string;
  tender_title: string;
  reference_no: string;
  body: string;
  sender_type: "contractor" | "administrator";
  created_at: string;
  unread_count: number;
}

export default async function AdminMessagesPage() {
  const admin = await requireAdmin();
  const conversations = await query<ConversationRow>(
    `SELECT b.id AS bid_id, b.status, p.company_name, t.title AS tender_title, t.reference_no,
            latest.body, latest.sender_type, latest.created_at,
            (SELECT count(*)::int FROM bid_messages unread
             WHERE unread.bid_id = b.id AND unread.sender_type = 'contractor' AND unread.read_by_admin_at IS NULL) AS unread_count
     FROM bids b
     JOIN contractor_profiles p ON p.user_id = b.contractor_id
     JOIN tenders t ON t.id = b.tender_id
     JOIN LATERAL (
       SELECT body, sender_type, created_at FROM bid_messages
       WHERE bid_id = b.id ORDER BY created_at DESC, id DESC LIMIT 1
     ) latest ON true
     ORDER BY latest.created_at DESC`,
  );

  return <AdminShell username={admin.username}>
    <div className="mb-8"><p className="eyebrow">Secure communications</p><h1 className="mt-2 font-display text-3xl font-bold text-slate-950">Procurement messages</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Private, bid-linked conversations between UCH Procurement and registered contractors.</p></div>
    <section className="glass-card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-5"><span className="rounded-xl bg-uch-green-light p-2.5 text-uch-green"><MessagesSquare size={21} /></span><div><h2 className="font-bold text-slate-950">Conversation inbox</h2><p className="text-xs text-slate-500">Newest activity appears first</p></div></div>
      {conversations.rows.length ? <div className="divide-y divide-slate-200">{conversations.rows.map((conversation) => <Link key={conversation.bid_id} href={`/admin/bids/${conversation.bid_id}#messages`} className="interactive-row block p-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-bold text-slate-950">{conversation.company_name}</p>{conversation.unread_count > 0 && <span className="rounded-full bg-red-500 px-2.5 py-1 text-[10px] font-bold text-white">{conversation.unread_count} new</span>}</div><p className="mt-1 text-sm font-medium text-uch-green">{conversation.reference_no} · {conversation.tender_title}</p><p className={`mt-3 line-clamp-2 text-sm ${conversation.unread_count ? "font-semibold text-slate-800" : "text-slate-600"}`}><span className="text-slate-400">{conversation.sender_type === "administrator" ? "You: " : "Contractor: "}</span>{conversation.body}</p></div><div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end"><BidStatusBadge status={conversation.status} /><time className="text-xs text-slate-400" dateTime={conversation.created_at}>{new Date(conversation.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}</time></div></div>
      </Link>)}</div> : <div className="p-14 text-center"><MessageCircle size={38} className="mx-auto text-slate-300" /><h2 className="mt-4 font-display text-xl font-bold text-slate-800">No conversations yet</h2><p className="mt-2 text-sm text-slate-500">Messages sent from a bid review page will appear here.</p></div>}
    </section>
  </AdminShell>;
}
