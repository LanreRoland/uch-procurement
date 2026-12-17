import { notFound } from "next/navigation";
import { getPublishedNotice } from "@/lib/cms/notices";
import { createNoticePdf } from "@/lib/pdf/notice";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const notice = await getPublishedNotice(id);
  if (!notice) notFound();
  const bytes = await createNoticePdf(notice);
  const filename = `${notice.type}-${notice.ref_no || notice.title}`.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="uch-${filename}.pdf"`,
      "Cache-Control": "public, max-age=300, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
