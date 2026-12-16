import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/cms/auth";
import { query } from "@/lib/cms/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; documentId: string }> }) {
  if (!(await getAdminSession())) return new NextResponse("Unauthorized", { status: 401 });
  const { id, documentId } = await params;
  const { rows } = await query<{ original_name: string; mime_type: string; content: Buffer }>("SELECT original_name, mime_type, content FROM bid_documents WHERE id = $1 AND bid_id = $2", [documentId, id]);
  const document = rows[0];
  if (!document) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(document.content), { headers: { "Content-Type": document.mime_type, "Content-Disposition": `inline; filename="${document.original_name.replace(/["\r\n]/g, "_")}"`, "Cache-Control": "private, no-store" } });
}
