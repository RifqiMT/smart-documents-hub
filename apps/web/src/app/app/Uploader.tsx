"use client";

import { useCallback, useState } from "react";
import type { Document } from "@/lib/api";
import { api } from "@/lib/api";
import { formatBytes } from "@/lib/format";

type Props = {
  label: string;
  multiple?: boolean;
  onUploaded: (docs: Document[]) => void;
};

export function Uploader({ label, multiple = true, onUploaded }: Props) {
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
        className={`block cursor-pointer border border-dashed px-6 py-10 text-center ${
          drag ? "border-stamp bg-white" : "border-ink/30 bg-white/70"
        }`}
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
        <p className="font-serif text-xl">{label}</p>
        <p className="mt-2 text-sm text-ink/60">
          {busy ? "Uploading…" : "Drop files or click to browse. Images, Office, and PDF."}
        </p>
      </label>
      {error ? <p className="mt-3 text-sm text-stamp">{error}</p> : null}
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
    <ul className="mt-6 divide-y divide-rule border border-ink/10 bg-white">
      {documents.map((doc) => {
        const active = selected.includes(doc.id);
        return (
          <li key={doc.id}>
            <button
              type="button"
              onClick={() => onToggle(doc.id)}
              className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm ${
                active ? "bg-forest/10" : ""
              }`}
            >
              <span>
                <span className="font-medium">{doc.original_filename}</span>
                <span className="ml-2 text-ink/50">
                  {doc.extension} · {formatBytes(doc.size_bytes)}
                </span>
              </span>
              <span className="text-xs uppercase tracking-widest">{active ? "Selected" : "Select"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
