import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import type { Notice } from "@/lib/cms/types";

const pageWidth = 595.28;
const pageHeight = 841.89;
const margin = 42;
const green = rgb(0, 0.302, 0.161);
const darkGreen = rgb(0, 0.2, 0.098);
const gold = rgb(0.788, 0.635, 0.153);
const slate = rgb(0.16, 0.2, 0.25);
const muted = rgb(0.4, 0.44, 0.5);

const typeLabels: Record<Notice["type"], string> = {
  tender: "Tender Notice",
  notice: "General Notice",
  award: "Contract Award",
  advert: "Advert",
};

function decodeHtml(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>|<\/h[1-6]>|<\/li>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) line = candidate;
      else {
        if (line) lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function deadlineState(deadline: string | null) {
  if (!deadline) return { label: "Published", color: rgb(0.1, 0.35, 0.65) };
  const end = new Date(`${deadline.slice(0, 10)}T23:59:59+01:00`).getTime();
  return end >= Date.now()
    ? { label: "Open", color: rgb(0.05, 0.5, 0.25) }
    : { label: "Closed", color: rgb(0.75, 0.08, 0.1) };
}

function formattedDate(value: string) {
  return new Date(value).toLocaleDateString("en-NG", { year: "numeric", month: "long", day: "numeric", timeZone: "Africa/Lagos" });
}

function drawPageChrome(page: PDFPage, logo: PDFImage, bold: PDFFont, regular: PDFFont, continuation: boolean) {
  page.drawImage(logo, { x: 150, y: 245, width: 295, height: 295, opacity: 0.055 });
  page.drawRectangle({ x: 0, y: pageHeight - 84, width: pageWidth, height: 84, color: darkGreen });
  page.drawImage(logo, { x: margin, y: pageHeight - 69, width: 50, height: 50 });
  page.drawText("UNIVERSITY COLLEGE HOSPITAL, IBADAN", { x: 105, y: pageHeight - 38, size: 10, font: bold, color: gold });
  page.drawText(continuation ? "OFFICIAL PROCUREMENT NOTICE · CONTINUED" : "OFFICIAL PROCUREMENT NOTICE", { x: 105, y: pageHeight - 58, size: 8, font: regular, color: rgb(0.82, 0.88, 0.84) });
}

export async function createNoticePdf(notice: Notice) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(notice.title);
  pdf.setAuthor("University College Hospital, Ibadan");
  pdf.setSubject(typeLabels[notice.type]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedJpg(await fs.readFile(path.join(process.cwd(), "public", "logo.jpg")));
  const state = deadlineState(notice.deadline);
  let page = pdf.addPage([pageWidth, pageHeight]);
  drawPageChrome(page, logo, bold, regular, false);
  let y = pageHeight - 120;

  page.drawText(typeLabels[notice.type].toUpperCase(), { x: margin, y, size: 9, font: bold, color: green });
  page.drawRectangle({ x: pageWidth - 112, y: y - 7, width: 70, height: 22, color: state.color });
  page.drawText(state.label.toUpperCase(), { x: pageWidth - 94, y, size: 8, font: bold, color: rgb(1, 1, 1) });
  y -= 30;
  for (const line of wrapText(notice.title, bold, 20, pageWidth - margin * 2)) {
    page.drawText(line, { x: margin, y, size: 20, font: bold, color: slate });
    y -= 25;
  }
  y -= 4;
  if (notice.ref_no) {
    page.drawText(`Reference: ${notice.ref_no}`, { x: margin, y, size: 9, font: bold, color: muted });
    y -= 17;
  }
  page.drawText(`Published: ${formattedDate(notice.created_at)}`, { x: margin, y, size: 9, font: regular, color: muted });
  if (notice.deadline) page.drawText(`${state.label === "Open" ? "Submission deadline" : "Closed"}: ${formattedDate(notice.deadline)}`, { x: 295, y, size: 9, font: bold, color: state.color });
  y -= 25;
  page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 1, color: gold });
  y -= 25;

  const content = decodeHtml(notice.body || notice.summary);
  const lines = wrapText(content, regular, 10.5, pageWidth - margin * 2);
  for (const line of lines) {
    if (y < 62) {
      page = pdf.addPage([pageWidth, pageHeight]);
      drawPageChrome(page, logo, bold, regular, true);
      y = pageHeight - 115;
    }
    if (line) page.drawText(line, { x: margin, y, size: 10.5, font: regular, color: slate });
    y -= line ? 15 : 10;
  }

  const pages = pdf.getPages();
  pages.forEach((item, index) => {
    item.drawLine({ start: { x: margin, y: 40 }, end: { x: pageWidth - margin, y: 40 }, thickness: 0.6, color: rgb(0.82, 0.84, 0.86) });
    item.drawText("UCH Procurement Department · Official public document", { x: margin, y: 24, size: 7.5, font: regular, color: muted });
    item.drawText(`Page ${index + 1} of ${pages.length}`, { x: pageWidth - 82, y: 24, size: 7.5, font: regular, color: muted });
  });
  return await pdf.save();
}
