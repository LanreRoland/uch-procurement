import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/cms/auth";
import { getContractorRegistration } from "@/lib/contractors/admin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { document } = await getContractorRegistration(id);
  if (!document) return new NextResponse("Document not found", { status: 404 });
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.storage.from("contractor-documents").createSignedUrl(document.storage_path, 60);
  if (error || !data?.signedUrl) return new NextResponse("Secure document access is unavailable", { status: 503 });
  return NextResponse.redirect(data.signedUrl, { status: 302, headers: { "Cache-Control": "no-store, private" } });
}
