import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; proposalId: string }> }) {
  if (!(await getAdminSession())) return new NextResponse("Unauthorized", { status: 401 });
  const { id, proposalId } = await params;
  const { rows } = await query<{ original_name: string; mime_type: string; content: Buffer }>(
    "SELECT original_name, mime_type, content FROM bid_proposal_documents WHERE id = $1 AND bid_id = $2",
    [proposalId, id],
  );
  const proposal = rows[0];
  if (!proposal) return new NextResponse("Not found", { status: 404 });
  const safeName = proposal.original_name.replace(/["\\\r\n]/g, "_");
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(proposal.content), { headers: { "Content-Type": proposal.mime_type, "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
