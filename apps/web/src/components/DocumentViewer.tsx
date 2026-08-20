"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, X } from "lucide-react";
import {
  api,
  downloadDocument,
  fetchDocumentFile,
  fetchDocumentPreview,
  fetchDocumentPreviewPdf,
  type Document,
} from "@/lib/api";
import { parsePreviewRows, previewMode, type PreviewMode } from "@/lib/preview";

type ViewerDoc = Pick<Document, "id" | "original_filename"> &
  Partial<Pick<Document, "extension" | "mime_type">>;

type OfficeView = "pdf" | "text";

export function DocumentViewer({
  document: doc,
  className = "",
}: {
  document: ViewerDoc;
  className?: string;
}) {
  const mode = previewMode(doc);
  const [fileUrl, setFileUrl] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [brokenImage, setBrokenImage] = useState(false);
  const [officeView, setOfficeView] = useState<OfficeView>("pdf");
  const [pdfAvailable, setPdfAvailable] = useState(false);

  useEffect(() => {
    const urls: string[] = [];
    let cancelled = false;
    setBusy(true);
    setError("");
    setText("");
    setFileUrl("");
    setBrokenImage(false);
    setPdfAvailable(false);
    setOfficeView("pdf");

    async function load() {
      try {
        if (mode === "image") {
          try {
            const preview = await fetchDocumentPreview(doc.id);
            urls.push(preview.url);
            if (!cancelled) setFileUrl(preview.url);
          } catch {
            const original = await fetchDocumentFile(doc.id);
            urls.push(original.url);
            if (!cancelled) setFileUrl(original.url);
          }
        } else if (mode === "pdf" || mode === "html") {
          const file = await fetchDocumentFile(doc.id);
          urls.push(file.url);
          if (!cancelled) setFileUrl(file.url);
        } else if (mode === "office") {
          try {
            const pdf = await fetchDocumentPreviewPdf(doc.id);
            urls.push(pdf.url);
            if (!cancelled) {
              setFileUrl(pdf.url);
              setPdfAvailable(true);
              setOfficeView("pdf");
            }
          } catch {
            if (!cancelled) {
              setPdfAvailable(false);
              setOfficeView("text");
            }
          }
        }

        if (mode === "text" || mode === "office" || mode === "html") {
          const result = await api.documentText(doc.id);
          if (!cancelled && result.text) setText(result.text);
        }
        if (mode === "text") {
          const file = await fetchDocumentFile(doc.id);
          urls.push(file.url);
          const fallback = await file.blob.text();
          if (!cancelled && fallback.trim()) {
            setText((current) => current || fallback);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not open the file");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [doc.id, mode]);

  const showOfficeToggle = mode === "office" && pdfAvailable && Boolean(text);

  return (
    <div className={`overflow-hidden rounded-xl bg-paper/70 ${className}`}>
      {showOfficeToggle ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-rule px-4 py-2.5">
          <p className="mr-auto text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Preview</p>
          <button
            type="button"
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              officeView === "pdf" ? "bg-ink text-paper" : "border border-ink/15 text-ink/70"
            }`}
            onClick={() => setOfficeView("pdf")}
          >
            Pages
          </button>
          <button
            type="button"
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              officeView === "text" ? "bg-ink text-paper" : "border border-ink/15 text-ink/70"
            }`}
            onClick={() => setOfficeView("text")}
          >
            Extracted text
          </button>
        </div>
      ) : null}
      {busy ? <p className="px-4 py-16 text-center text-sm text-ink/55">Opening the original…</p> : null}
      {error ? <p className="px-4 py-10 text-center text-sm text-stamp">{error}</p> : null}
      {!busy && !error ? (
        <PreviewBody
          mode={mode}
          filename={doc.original_filename}
          fileUrl={fileUrl}
          text={text}
          brokenImage={brokenImage}
          onBrokenImage={() => setBrokenImage(true)}
          officeView={officeView}
          pdfAvailable={pdfAvailable}
        />
      ) : null}
    </div>
  );
}

function PreviewBody({
  mode,
  filename,
  fileUrl,
  text,
  brokenImage,
  onBrokenImage,
  officeView,
  pdfAvailable,
}: {
  mode: PreviewMode;
  filename: string;
  fileUrl: string;
  text: string;
  brokenImage: boolean;
  onBrokenImage: () => void;
  officeView: OfficeView;
  pdfAvailable: boolean;
}) {
  if (mode === "image" && fileUrl && !brokenImage) {
    return (
      <div className="flex max-h-[min(72vh,720px)] items-center justify-center p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={fileUrl}
          alt={filename}
          className="max-h-[min(68vh,680px)] max-w-full object-contain"
          onError={onBrokenImage}
        />
      </div>
    );
  }

  if (mode === "pdf" && fileUrl) {
    return <PdfFrame title={filename} src={fileUrl} />;
  }

  if (mode === "office" && officeView === "pdf" && pdfAvailable && fileUrl) {
    return <PdfFrame title={filename} src={fileUrl} />;
  }

  if (mode === "html" && fileUrl) {
    return (
      <iframe
        title={filename}
        src={fileUrl}
        sandbox=""
        className="h-[min(64vh,640px)] w-full bg-white"
      />
    );
  }

  if (text) {
    return <StructuredText text={text} />;
  }

  return (
    <div className="px-4 py-10 text-center text-sm leading-relaxed text-ink/65">
      <p>
        {mode === "image"
          ? "This image could not be drawn in the browser."
          : mode === "office"
            ? "No page preview or extracted text is available for this file yet. Download remains available in the header."
            : "No native preview was extracted from this file."}{" "}
        {mode !== "office" ? "Download remains available in the header." : null}
      </p>
    </div>
  );
}

function PdfFrame({ title, src }: { title: string; src: string }) {
  return <iframe title={title} src={src} className="h-[min(72vh,720px)] w-full bg-white" />;
}

function StructuredText({ text }: { text: string }) {
  const blocks = splitPreviewBlocks(text);
  if (parsePreviewRows(text).length >= 2 && blocks.length <= 1 && !blocks[0]?.heading) {
    return (
      <div className="max-h-[min(64vh,640px)] overflow-auto p-4">
        <PreviewTable rows={parsePreviewRows(text)} />
      </div>
    );
  }
  return (
    <div className="max-h-[min(64vh,640px)] space-y-4 overflow-auto p-4">
      {blocks.map((block, index) => {
        const rows = parsePreviewRows(block.body);
        const isSlide = /^slide\s+\d+/i.test(block.heading);
        return (
          <section
            key={index}
            className={
              isSlide
                ? "rounded-xl border border-ink/10 bg-white px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
                : undefined
            }
          >
            {block.heading ? (
              <h3 className={`mb-2 text-sm font-semibold tracking-tight ${isSlide ? "text-stamp" : ""}`}>
                {block.heading}
              </h3>
            ) : null}
            {rows.length >= 2 ? (
              <PreviewTable rows={rows} />
            ) : (
              <pre className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">{block.body || "—"}</pre>
            )}
          </section>
        );
      })}
    </div>
  );
}

function splitPreviewBlocks(text: string): { heading: string; body: string }[] {
  const chunks = text.split(/\n(?=# )/);
  return chunks.map((chunk) => {
    const lines = chunk.split("\n");
    const heading = lines[0].startsWith("# ") ? lines[0].slice(2).trim() : "";
    const body = (heading ? lines.slice(1).join("\n") : chunk).trim();
    return { heading, body };
  });
}

function PreviewTable({ rows }: { rows: string[][] }) {
  const [head, ...body] = rows;
  return (
    <div className="overflow-x-auto rounded-lg ring-1 ring-ink/10">
      <table className="w-full min-w-[320px] text-left text-sm">
        <thead className="bg-rail text-paper">
          <tr>
            {head.map((cell, index) => (
              <th key={index} className="px-3 py-2 font-medium">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, rowIndex) => (
            <tr key={rowIndex} className="table-row">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DocumentPreviewDialog({
  document: doc,
  onClose,
}: {
  document: ViewerDoc | null;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!doc) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [doc, onClose]);

  if (!doc || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button type="button" className="absolute inset-0 bg-ink/55" aria-label="Close preview" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={doc.original_filename}
        className="card relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-b-none sm:rounded-xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.16em] text-ink/45">Original</p>
            <p className="mt-1 break-words text-base font-bold tracking-tight sm:truncate sm:text-lg">{doc.original_filename}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className="btn-ghost px-3 py-1.5 text-xs sm:text-sm"
              onClick={() => void downloadDocument(doc.id, doc.original_filename)}
            >
              Download
            </button>
            <button type="button" className="rounded-lg p-2 text-ink/60 hover:bg-paper hover:text-ink" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </header>
        <DocumentViewer document={doc} className="rounded-none bg-paper/50" />
      </div>
    </div>,
    document.body
  );
}

export function PreviewButton({
  document: doc,
  className = "",
  variant = "link",
  title,
}: {
  document: ViewerDoc;
  className?: string;
  variant?: "link" | "toolbar";
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const linkClass = className || "underline underline-offset-4";
  const toolbarClass = ["doc-action", className].filter(Boolean).join(" ");

  return (
    <>
      <button
        type="button"
        className={variant === "toolbar" ? toolbarClass : linkClass}
        title={title}
        onClick={() => setOpen(true)}
      >
        {variant === "toolbar" ? (
          <>
            <Eye size={15} strokeWidth={2} className="doc-action-icon" aria-hidden />
            <span className="doc-action-label">View</span>
          </>
        ) : (
          "View"
        )}
      </button>
      {open ? <DocumentPreviewDialog document={doc} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
