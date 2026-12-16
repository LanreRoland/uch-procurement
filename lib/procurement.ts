import { query } from "@/lib/cms/db";

export type TenderStatus = "draft" | "open" | "closed" | "awarded" | "cancelled";
export type TenderAvailability = "open" | "scheduled" | "closed";

export interface Tender {
  id: string;
  reference_no: string;
  title: string;
  category: string;
  department: string;
  summary: string;
  description: string;
  status: TenderStatus;
  opens_at: string;
  deadline: string;
  contact_email: string | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export interface TenderRequirement {
  id: string;
  tender_id: string;
  title: string;
  description: string;
  required: boolean;
  sort_order: number;
}

export interface TenderAddendum {
  id: string;
  tender_id: string;
  title: string;
  body: string;
  published_at: string;
}

export async function listPublicTenders(search = "") {
  const term = `%${search.trim()}%`;
  const { rows } = await query<Tender & { requirement_count: string }>(
    `SELECT t.*, count(r.id)::text AS requirement_count
     FROM tenders t LEFT JOIN tender_requirements r ON r.tender_id = t.id
     WHERE t.status IN ('open', 'closed', 'awarded')
       AND t.published_at IS NOT NULL
       AND ($1 = '%%' OR t.title ILIKE $1 OR t.reference_no ILIKE $1 OR t.category ILIKE $1)
     GROUP BY t.id
     ORDER BY CASE WHEN t.status = 'open' AND t.deadline > now() THEN 0 ELSE 1 END, t.deadline ASC`,
    [term],
  );
  return rows.map((row) => ({ ...row, requirement_count: Number(row.requirement_count) }));
}

export async function getTender(id: string, includeDraft = false) {
  const tenderResult = await query<Tender>(
    `SELECT * FROM tenders WHERE id = $1 ${includeDraft ? "" : "AND published_at IS NOT NULL"} LIMIT 1`,
    [id],
  );
  const tender = tenderResult.rows[0] ?? null;
  if (!tender) return { tender: null, requirements: [] as TenderRequirement[], addenda: [] as TenderAddendum[] };
  const [requirementResult, addendaResult] = await Promise.all([
    query<TenderRequirement>("SELECT * FROM tender_requirements WHERE tender_id = $1 ORDER BY sort_order, created_at", [id]),
    query<TenderAddendum>("SELECT id, tender_id, title, body, published_at FROM tender_addenda WHERE tender_id = $1 ORDER BY published_at DESC", [id]),
  ]);
  return { tender, requirements: requirementResult.rows, addenda: addendaResult.rows };
}

export async function listAdminTenders() {
  const { rows } = await query<Tender & { bid_count: string }>(
    `SELECT t.*, count(b.id)::text AS bid_count
     FROM tenders t LEFT JOIN bids b ON b.tender_id = t.id
     GROUP BY t.id ORDER BY t.created_at DESC`,
  );
  return rows.map((row) => ({ ...row, bid_count: Number(row.bid_count) }));
}

export function tenderIsOpen(tender: Tender) {
  return tenderAvailability(tender) === "open";
}

export function tenderAvailability(tender: Tender, now = Date.now()): TenderAvailability {
  if (tender.status !== "open") return "closed";
  const opensAt = new Date(tender.opens_at).getTime();
  const deadline = new Date(tender.deadline).getTime();
  if (!Number.isFinite(opensAt) || !Number.isFinite(deadline) || deadline <= now) return "closed";
  return opensAt > now ? "scheduled" : "open";
}

export function formatPortalDate(value: string) {
  return new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  });
}
