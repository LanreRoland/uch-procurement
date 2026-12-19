import { NextResponse } from "next/server";
import { requireContractor } from "@/lib/contractors/auth";
import { query } from "@/lib/cms/db";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; documentId: string }> }) {
  const account = await requireContractor();
  const { id, documentId } = await params;
  const { rows } = await query<{ original_name: string; mime_type: string; content: Buffer }>(
    `SELECT d.original_name, d.mime_type, d.content
     FROM bid_documents d JOIN bids b ON b.id = d.bid_id
     WHERE d.id = $1 AND d.bid_id = $2 AND b.contractor_id = $3`,
    [documentId, id, account.id],
  );
  const document = rows[0];
  if (!document) return new NextResponse("Document not found", { status: 404 });
  const safeName = document.original_name.replace(/["\\\r\n]/g, "_");
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(document.content), { headers: { "Content-Type": document.mime_type, "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
