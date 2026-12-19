import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/cms/auth";
import { getContractorDocumentContent } from "@/lib/contractors/admin";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const document = await getContractorDocumentContent(id);
  if (!document) return new NextResponse("Document not found", { status: 404 });
  const safeName = document.original_name.replace(/["\\\r\n]/g, "_");
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(document.content), {
    status: 200,
    headers: {
      "Content-Type": document.mime_type,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
