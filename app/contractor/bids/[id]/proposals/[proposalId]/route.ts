import { NextResponse } from "next/server";
import { requireContractor } from "@/lib/contractors/auth";
import { query } from "@/lib/cms/db";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; proposalId: string }> }) {
  const account = await requireContractor();
  const { id, proposalId } = await params;
  const { rows } = await query<{ original_name: string; mime_type: string; content: Buffer }>(
    `SELECT p.original_name, p.mime_type, p.content FROM bid_proposal_documents p
     JOIN bids b ON b.id = p.bid_id WHERE p.id = $1 AND p.bid_id = $2 AND b.contractor_id = $3`,
    [proposalId, id, account.id],
  );
  const proposal = rows[0];
  if (!proposal) return new NextResponse("Not found", { status: 404 });
  const safeName = proposal.original_name.replace(/["\\\r\n]/g, "_");
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(proposal.content), { headers: { "Content-Type": proposal.mime_type, "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
