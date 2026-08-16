"use client";

import { useState } from "react";
import { DocumentList, Uploader } from "../Uploader";
import { api, downloadDocument, type Document, type Job } from "@/lib/api";

const TARGETS = [
  { id: "pdf", label: "PDF" },
  { id: "docx", label: "Word" },
  { id: "txt", label: "Text" },
  { id: "rtf", label: "RTF" },
  { id: "html", label: "HTML" },
  { id: "xlsx", label: "Excel" },
  { id: "pptx", label: "PowerPoint" },
  { id: "png", label: "PNG" },
  { id: "jpeg", label: "JPEG" },
] as const;

export default function ConvertPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [target, setTarget] = useState<(typeof TARGETS)[number]["id"]>("pdf");
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function onUploaded(incoming: Document[]) {
    setDocs((prev) => [...incoming, ...prev]);
    setSelected(incoming.map((d) => d.id));
  }

  async function convert() {
    if (!selected.length) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.convert(selected, undefined, target);
      setJob(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Convert failed");
    } finally {
      setBusy(false);
    }
  }

  const outputName =
    (typeof job?.meta?.output_filename === "string" && job.meta.output_filename) ||
    `converted.${target === "jpeg" ? "jpg" : target}`;

  return (
    <div>
      <h1 className="font-serif text-4xl">Convert documents</h1>
      <p className="mt-2 max-w-2xl text-ink/70">
        Turn images and office files into PDF, or export PDF files to Word, text, HTML, Excel,
        PowerPoint, PNG, or JPEG. Multiple sources are combined first, then written to the format
        you pick.
      </p>
      <div className="mt-8">
        <Uploader label="Add source files" onUploaded={onUploaded} />
      </div>
      <DocumentList
        documents={docs}
        selected={selected}
        onToggle={(id: string) =>
          setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
        }
      />
      <fieldset className="mt-8">
        <legend className="text-sm uppercase tracking-[0.2em] text-ink/50">Output format</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {TARGETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTarget(item.id)}
              className={
                target === item.id
                  ? "bg-ink px-3 py-1.5 text-sm text-paper"
                  : "border border-ink px-3 py-1.5 text-sm"
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>
      <button
        onClick={convert}
        disabled={busy || !selected.length}
        className="mt-6 bg-stamp px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-50"
      >
        {busy ? "Converting…" : `Convert selected to ${TARGETS.find((item) => item.id === target)?.label}`}
      </button>
      {error ? <p className="mt-3 text-sm text-stamp">{error}</p> : null}
      {job ? (
        <div className="mt-8 border border-ink/10 bg-white p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-ink/50">Job {job.status}</p>
          {job.status === "failed" ? <p className="mt-2 text-stamp">{job.error_message}</p> : null}
          {job.output_document_id ? (
            <button
              className="mt-4 border border-ink px-4 py-2 text-sm"
              onClick={() => downloadDocument(job.output_document_id!, outputName)}
            >
              Download {outputName}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
