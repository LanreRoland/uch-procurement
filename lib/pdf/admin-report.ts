import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";

export interface ReportColumn {
  label: string;
  width: number;
}

export interface ConfidentialReportInput {
  title: string;
  subtitle: string;
  filename: string;
  generatedBy: string;
  columns: ReportColumn[];
  rows: string[][];
}

const pageWidth = 841.89;
const pageHeight = 595.28;
const margin = 36;
const green = rgb(0, 0.302, 0.161);
const darkGreen = rgb(0, 0.2, 0.098);
const gold = rgb(0.788, 0.635, 0.153);
const slate = rgb(0.2, 0.25, 0.31);
const muted = rgb(0.43, 0.47, 0.53);
const line = rgb(0.86, 0.88, 0.9);
const paleGreen = rgb(0.94, 0.98, 0.96);
const confidential = rgb(0.72, 0.08, 0.09);

function fitText(value: unknown, font: PDFFont, size: number, maxWidth: number) {
  const normalized = String(value ?? "—").replace(/\s+/g, " ").trim() || "—";
  if (font.widthOfTextAtSize(normalized, size) <= maxWidth) return normalized;
  let text = normalized;
  while (text.length > 1 && font.widthOfTextAtSize(`${text}…`, size) > maxWidth) text = text.slice(0, -1);
  return `${text}…`;
}

function lagosTimestamp() {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date());
}

function drawReportHeader(input: ConfidentialReportInput, page: PDFPage, bold: PDFFont, regular: PDFFont, logo: PDFImage) {
  page.drawRectangle({ x: 0, y: pageHeight - 94, width: pageWidth, height: 94, color: darkGreen });
  page.drawImage(logo, { x: margin, y: pageHeight - 76, width: 52, height: 52 });
  page.drawText("UNIVERSITY COLLEGE HOSPITAL, IBADAN", { x: 102, y: pageHeight - 36, size: 9, font: bold, color: gold });
  page.drawText(input.title, { x: 102, y: pageHeight - 61, size: 18, font: bold, color: rgb(1, 1, 1) });
  page.drawText(fitText(input.subtitle, regular, 8, 430), { x: 102, y: pageHeight - 78, size: 8, font: regular, color: rgb(0.78, 0.86, 0.82) });
  page.drawRectangle({ x: pageWidth - 180, y: pageHeight - 60, width: 144, height: 28, color: confidential, borderColor: rgb(0.9, 0.35, 0.35), borderWidth: 1 });
  page.drawText("CONFIDENTIAL", { x: pageWidth - 160, y: pageHeight - 50, size: 11, font: bold, color: rgb(1, 1, 1) });
}

function drawTableHeader(page: PDFPage, columns: ReportColumn[], bold: PDFFont, y: number) {
  page.drawRectangle({ x: margin, y: y - 23, width: pageWidth - margin * 2, height: 25, color: green });
  let x = margin + 6;
  for (const column of columns) {
    page.drawText(fitText(column.label.toUpperCase(), bold, 7, column.width - 10), { x, y: y - 14, size: 7, font: bold, color: rgb(1, 1, 1) });
    x += column.width;
  }
}

export async function createConfidentialAdminReport(input: ConfidentialReportInput) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(input.title);
  pdf.setAuthor("University College Hospital, Ibadan");
  pdf.setSubject("Confidential procurement administration report");
  pdf.setKeywords(["UCH", "procurement", "confidential"]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logoBytes = await fs.readFile(path.join(process.cwd(), "public", "logo.jpg"));
  const logo = await pdf.embedJpg(logoBytes);
  const rowHeight = 29;
  let page: PDFPage;
  let y = 0;
  let rowIndex = 0;

  const newPage = () => {
    page = pdf.addPage([pageWidth, pageHeight]);
    drawReportHeader(input, page, bold, regular, logo);
    y = pageHeight - 125;
    drawTableHeader(page, input.columns, bold, y);
    y -= 29;
  };

  newPage();
  if (input.rows.length === 0) {
    page!.drawText("No records were available when this report was generated.", { x: margin + 8, y: y - 16, size: 10, font: regular, color: muted });
  }
  for (const row of input.rows) {
    if (y - rowHeight < 52) newPage();
    if (rowIndex % 2 === 0) page!.drawRectangle({ x: margin, y: y - 22, width: pageWidth - margin * 2, height: rowHeight, color: paleGreen });
    let x = margin + 6;
    row.forEach((cell, index) => {
      const column = input.columns[index];
      if (!column) return;
      page!.drawText(fitText(cell, regular, 7.5, column.width - 10), { x, y: y - 12, size: 7.5, font: regular, color: slate });
      x += column.width;
    });
    page!.drawLine({ start: { x: margin, y: y - 22 }, end: { x: pageWidth - margin, y: y - 22 }, thickness: 0.5, color: line });
    y -= rowHeight;
    rowIndex += 1;
  }

  const generated = `Generated ${lagosTimestamp()} WAT by ${input.generatedBy}`;
  const pages = pdf.getPages();
  pages.forEach((item, index) => {
    item.drawLine({ start: { x: margin, y: 38 }, end: { x: pageWidth - margin, y: 38 }, thickness: 0.7, color: line });
    item.drawText(fitText(generated, regular, 7, 520), { x: margin, y: 23, size: 7, font: regular, color: muted });
    item.drawText("CONFIDENTIAL · AUTHORIZED PROCUREMENT USE ONLY", { x: pageWidth / 2 - 112, y: 23, size: 7, font: bold, color: confidential });
    item.drawText(`Page ${index + 1} of ${pages.length}`, { x: pageWidth - 84, y: 23, size: 7, font: regular, color: muted });
  });

  return { bytes: await pdf.save(), filename: input.filename };
}

export function pdfResponse(report: { bytes: Uint8Array; filename: string }) {
  return new Response(report.bytes as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${report.filename}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
