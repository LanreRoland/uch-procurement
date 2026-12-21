"use server";

import { revalidatePath } from "next/cache";
import { getPool } from "@/lib/cms/db";
import { requireAdmin } from "@/lib/cms/auth";
import { requireContractor } from "@/lib/contractors/auth";
import { sendProcurementMessageEmail } from "@/lib/email/brevo";

export interface MessageActionState {
  error?: string;
  sent?: number;
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateMessage(formData: FormData) {
  const bidId = String(formData.get("bid_id") || "");
  const body = String(formData.get("message") || "").replaceAll("\0", "").trim();
  if (!uuidPattern.test(bidId)) throw new Error("The bid conversation is invalid.");
  if (!body) throw new Error("Enter a message before sending.");
  if (body.length > 2000) throw new Error("Messages must be 2,000 characters or less.");
  return { bidId, body };
}

async function enforceRateLimit(client: import("pg").PoolClient, bidId: string, senderType: "contractor" | "administrator", senderId: string) {
  const recent = await client.query<{ count: string }>(
    `SELECT count(*)::text AS count FROM bid_messages
     WHERE bid_id = $1 AND sender_type = $2 AND sender_id = $3
       AND created_at > now() - interval '1 minute'`,
    [bidId, senderType, senderId],
  );
  if (Number(recent.rows[0]?.count || 0) >= 8) throw new Error("Please wait a minute before sending more messages.");
}

export async function sendContractorBidMessageAction(_state: MessageActionState, formData: FormData): Promise<MessageActionState> {
  try {
    const account = await requireContractor();
    const { bidId, body } = validateMessage(formData);
    const client = await getPool().connect();
    let notification: { company: string; tender: string } | null = null;
    try {
      await client.query("BEGIN");
      const bid = await client.query<{ company_name: string; title: string }>(
        `SELECT p.company_name, t.title FROM bids b
         JOIN contractor_profiles p ON p.user_id = b.contractor_id
         JOIN tenders t ON t.id = b.tender_id
         WHERE b.id = $1 AND b.contractor_id = $2 FOR UPDATE OF b`,
        [bidId, account.id],
      );
      if (!bid.rows[0]) throw new Error("This bid conversation was not found.");
      await enforceRateLimit(client, bidId, "contractor", account.id);
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO bid_messages (bid_id, sender_type, sender_id, body, read_by_contractor_at)
         VALUES ($1, 'contractor', $2, $3, now()) RETURNING id`,
        [bidId, account.id, body],
      );
      await client.query(
        `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
         VALUES ('contractor', $1, 'bid_message_sent', 'bid', $2, $3)`,
        [account.id, bidId, `Message ${inserted.rows[0].id}`],
      );
      notification = { company: bid.rows[0].company_name, tender: bid.rows[0].title };
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    const procurementEmail = process.env.PROCUREMENT_NOTIFICATION_EMAIL;
    if (notification && procurementEmail) {
      const adminUrl = (process.env.ADMIN_PORTAL_URL || "https://admin-uchprocurement.vercel.app").replace(/\/$/, "");
      await sendProcurementMessageEmail({ to: procurementEmail, senderLabel: notification.company, tenderTitle: notification.tender, excerpt: body.slice(0, 240), actionUrl: `${adminUrl}/admin/bids/${bidId}#messages` });
    }
    revalidatePath(`/contractor/bids/${bidId}`);
    return { sent: Date.now() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The message could not be sent." };
  }
}

export async function sendAdminBidMessageAction(_state: MessageActionState, formData: FormData): Promise<MessageActionState> {
  try {
    const admin = await requireAdmin();
    const { bidId, body } = validateMessage(formData);
    const client = await getPool().connect();
    let notification: { email: string; company: string; tender: string } | null = null;
    try {
      await client.query("BEGIN");
      const bid = await client.query<{ email: string; company_name: string; title: string }>(
        `SELECT a.email, p.company_name, t.title FROM bids b
         JOIN contractor_accounts a ON a.id = b.contractor_id
         JOIN contractor_profiles p ON p.user_id = b.contractor_id
         JOIN tenders t ON t.id = b.tender_id
         WHERE b.id = $1 FOR UPDATE OF b`,
        [bidId],
      );
      if (!bid.rows[0]) throw new Error("This bid conversation was not found.");
      await enforceRateLimit(client, bidId, "administrator", admin.username);
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO bid_messages (bid_id, sender_type, sender_id, body, read_by_admin_at)
         VALUES ($1, 'administrator', $2, $3, now()) RETURNING id`,
        [bidId, admin.username, body],
      );
      await client.query(
        `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
         VALUES ('administrator', $1, 'bid_message_sent', 'bid', $2, $3)`,
        [admin.username, bidId, `Message ${inserted.rows[0].id}`],
      );
      notification = { email: bid.rows[0].email, company: bid.rows[0].company_name, tender: bid.rows[0].title };
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    if (notification) {
      const contractorUrl = (process.env.CONTRACTOR_PORTAL_URL || "https://uch-procurement.vercel.app").replace(/\/$/, "");
      await sendProcurementMessageEmail({ to: notification.email, senderLabel: "UCH Procurement", tenderTitle: notification.tender, excerpt: body.slice(0, 240), actionUrl: `${contractorUrl}/contractor/bids/${bidId}#messages` });
    }
    revalidatePath(`/admin/bids/${bidId}`);
    revalidatePath("/admin/messages");
    return { sent: Date.now() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The message could not be sent." };
  }
}

export async function markContractorMessagesReadAction(bidId: string) {
  const account = await requireContractor();
  if (!uuidPattern.test(bidId)) return;
  const client = await getPool().connect();
  try {
    await client.query(
      `UPDATE bid_messages m SET read_by_contractor_at = now()
       FROM bids b WHERE m.bid_id = b.id AND b.id = $1 AND b.contractor_id = $2
         AND m.sender_type = 'administrator' AND m.read_by_contractor_at IS NULL`,
      [bidId, account.id],
    );
  } finally {
    client.release();
  }
  revalidatePath(`/contractor/bids/${bidId}`);
  revalidatePath("/contractor/dashboard");
}

export async function markAdminMessagesReadAction(bidId: string) {
  await requireAdmin();
  if (!uuidPattern.test(bidId)) return;
  const client = await getPool().connect();
  try {
    await client.query(
      `UPDATE bid_messages SET read_by_admin_at = now()
       WHERE bid_id = $1 AND sender_type = 'contractor' AND read_by_admin_at IS NULL
         AND EXISTS (SELECT 1 FROM bids WHERE id = $1)`,
      [bidId],
    );
  } finally {
    client.release();
  }
  revalidatePath(`/admin/bids/${bidId}`);
  revalidatePath("/admin/messages");
}
