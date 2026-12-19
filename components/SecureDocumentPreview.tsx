"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Download, Expand, FileText, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

type PreviewProps = { src: string; mimeType: string; fileName: string };

export default function SecureDocumentPreview({ src, mimeType, fileName }: PreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const isImage = mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf";
  const downloadUrl = `${src}${src.includes("?") ? "&" : "?"}download=1`;

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [expanded]);

  const zoomOut = () => setZoom((value) => Math.max(0.5, Number((value - 0.25).toFixed(2))));
  const zoomIn = () => setZoom((value) => Math.min(3, Number((value + 0.25).toFixed(2))));

  const toolbar = (modal = false) => <div className="flex flex-wrap items-center gap-1.5">
    {isImage && <>
      <button type="button" onClick={zoomOut} disabled={zoom <= 0.5} className="preview-tool" aria-label="Zoom out"><ZoomOut size={16} /></button>
      <span className={`min-w-12 text-center text-xs font-bold ${modal ? "text-white/80" : "text-slate-500"}`} aria-live="polite">{Math.round(zoom * 100)}%</span>
      <button type="button" onClick={zoomIn} disabled={zoom >= 3} className="preview-tool" aria-label="Zoom in"><ZoomIn size={16} /></button>
      <button type="button" onClick={() => setZoom(1)} className="preview-tool" aria-label="Reset zoom"><RotateCcw size={16} /></button>
    </>}
    {!modal && (isImage || isPdf) && <button type="button" onClick={() => setExpanded(true)} className="preview-tool" aria-label="Open full screen preview"><Expand size={16} /></button>}
    <a href={downloadUrl} download className="inline-flex items-center gap-1.5 rounded-lg bg-uch-green px-3 py-2 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:bg-uch-green-dark hover:shadow-md"><Download size={15} /> Download</a>
  </div>;

  return <>
    <details data-secure-document-preview className="group mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-uch-green/20 hover:shadow-md">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 marker:hidden">
        <div className="min-w-0"><p className="truncate text-xs font-bold text-slate-700" title={fileName}>{fileName}</p><p className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-400">Click to preview securely</p></div>
        <span className="inline-flex shrink-0 items-center gap-2 text-xs font-bold text-uch-green">Preview <ChevronDown size={17} className="transition-transform duration-200 group-open:rotate-180" /></span>
      </summary>
      <div className="flex flex-wrap items-center justify-end gap-3 border-y border-slate-200 bg-slate-50/70 px-3 py-2.5">
        {toolbar()}
      </div>

      {isImage ? <button type="button" onClick={() => setExpanded(true)} className="group relative flex h-72 w-full cursor-zoom-in items-center justify-center overflow-hidden bg-slate-100 p-4" aria-label={`Expand preview of ${fileName}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Preview of ${fileName}`} className="max-h-full max-w-full rounded-lg object-contain shadow-md transition duration-300 group-hover:scale-[1.02]" />
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-3 py-1.5 text-xs font-semibold text-white opacity-0 backdrop-blur transition group-hover:opacity-100"><Expand size={14} /> Full screen</span>
      </button> : isPdf ? <div className="relative h-80 bg-slate-100">
        <iframe src={src} title={`Preview of ${fileName}`} className="h-full w-full bg-white" />
        <button type="button" onClick={() => setExpanded(true)} className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur transition hover:bg-uch-green"><Expand size={14} /> Full screen</button>
      </div> : <div className="flex h-48 flex-col items-center justify-center p-6 text-center text-slate-500"><FileText size={34} /><p className="mt-3 text-sm font-semibold">Preview unavailable for this file type</p><p className="mt-1 text-xs">Download the secured original to view it.</p></div>}
    </details>

    {expanded && <div className="fixed inset-0 z-[100] flex flex-col bg-slate-950/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Preview of ${fileName}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white sm:px-6">
        <div className="min-w-0"><p className="truncate text-sm font-bold">{fileName}</p><p className="text-[10px] uppercase tracking-widest text-white/50">Secure document preview</p></div>
        <div className="flex items-center gap-2">{toolbar(true)}<button type="button" onClick={() => setExpanded(false)} className="rounded-lg border border-white/15 p-2 text-white transition hover:bg-white/10" aria-label="Close preview"><X size={20} /></button></div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
        {isImage ? <div className="flex min-h-full min-w-full items-center justify-center overflow-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`Full screen preview of ${fileName}`} className="h-auto max-w-none rounded-lg shadow-2xl transition-[width] duration-200" style={{ width: `${zoom * 75}%` }} />
        </div> : <iframe src={src} title={`Full screen preview of ${fileName}`} className="h-full min-h-[70vh] w-full rounded-lg bg-white" />}
      </div>
      <p className="pb-3 text-center text-[11px] text-white/45">Press Esc to close</p>
    </div>}
  </>;
}
