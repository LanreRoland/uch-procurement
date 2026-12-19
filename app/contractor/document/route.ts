import { NextResponse } from "next/server";
import { requireContractor } from "@/lib/contractors/auth";
import { query } from "@/lib/cms/db";

export async function GET(request: Request) {
  const account = await requireContractor();
  const { rows } = await query<{ original_name: string; mime_type: string; content: Buffer }>(
    "SELECT original_name, mime_type, content FROM contractor_documents WHERE user_id = $1 AND document_type = 'cac_certificate' LIMIT 1",
    [account.id],
  );
  const document = rows[0];
  if (!document) return new NextResponse("Document not found", { status: 404 });
  const safeName = document.original_name.replace(/["\\\r\n]/g, "_");
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(document.content), { headers: { "Content-Type": document.mime_type, "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
