"use client";

import { useCallback, useState } from "react";
import { Upload } from "lucide-react";
import type { Document } from "@/lib/api";
import { api } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { PreviewButton } from "@/components/DocumentViewer";
import { DocumentTypeChip, FileTypeMark } from "@/components/files";

type Props = {
  label: string;
  multiple?: boolean;
  compact?: boolean;
  onUploaded: (docs: Document[]) => void;
};

export function Uploader({ label, multiple = true, compact = false, onUploaded }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);

  const handle = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (!files.length) return;
      setBusy(true);
      setError("");
      try {
        const docs = await api.upload(files);
        onUploaded(docs);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setBusy(false);
      }
    },
    [onUploaded]
  );

  return (
    <div>
      <label
        className={`${drag ? "upload-zone-active" : "upload-zone-idle"} ${compact ? "upload-zone-compact" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handle(e.dataTransfer.files);
        }}
      >
        <input
          type="file"
          multiple={multiple}
          className="hidden"
          accept=".jpg,.jpeg,.png,.bmp,.tif,.tiff,.heif,.heic,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.csv"
          onChange={(e) => e.target.files && handle(e.target.files)}
        />
        <span
          className={`inline-flex items-center justify-center rounded-2xl bg-gradient-to-br from-paper to-white text-stamp ring-1 ring-ink/10 ${
            compact ? "h-10 w-10" : "h-12 w-12"
          }`}
        >
          <Upload size={compact ? 18 : 20} strokeWidth={1.75} />
        </span>
        <p className={`mt-4 font-bold tracking-tight ${compact ? "text-sm sm:text-base" : "text-base sm:text-lg md:text-xl"}`}>
          {busy ? "Uploading…" : label}
        </p>
        {!compact ? (
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink/60">
            Drop files here or tap to browse · Images, Office, and PDF
          </p>
        ) : (
          <p className="mx-auto mt-1.5 text-xs text-ink/55">Drop or tap to add more</p>
        )}
      </label>
      {error ? <p className="mt-3 rounded-lg border border-stamp/20 bg-stamp/5 px-3 py-2 text-sm text-stamp">{error}</p> : null}
    </div>
  );
}

export function DocumentList({
  documents,
  selected,
  onToggle,
}: {
  documents: Document[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  if (!documents.length) return null;
  return (
    <ul className="card mt-4 divide-y divide-rule overflow-hidden">
      {documents.map((doc) => {
        const active = selected.includes(doc.id);
        return (
          <li key={doc.id}>
            <div
              className={`flex w-full flex-col gap-3 px-4 py-3.5 text-sm transition duration-200 sm:flex-row sm:items-center sm:gap-3 ${
                active ? "bg-forest/[0.08]" : "hover:bg-paper/70"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <FileTypeMark extension={doc.extension} />
                <button type="button" onClick={() => onToggle(doc.id)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-semibold">{doc.original_filename}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink/50">
                    <DocumentTypeChip category={doc.ocr_category || (doc.has_ocr ? "other" : null)} />
                    <span>
                      {doc.extension} · {formatBytes(doc.size_bytes)}
                    </span>
                  </span>
                </button>
              </div>
              <span className="flex shrink-0 items-center justify-end gap-2">
                <PreviewButton document={doc} className="min-h-9 px-2 text-xs font-semibold text-ink/55 hover:text-ink" />
                <button
                  type="button"
                  onClick={() => onToggle(doc.id)}
                  className={`min-h-9 rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest transition duration-200 ${
                    active ? "bg-forest text-paper shadow-soft" : "bg-paper text-ink/45 ring-1 ring-ink/10 hover:text-ink"
                  }`}
                >
                  {active ? "Selected" : "Add"}
                </button>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
