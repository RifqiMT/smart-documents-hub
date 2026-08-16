"use client";

import { useState } from "react";
import { DocumentList, Uploader } from "../Uploader";
import { api, downloadDocument, type Document, type Job } from "@/lib/api";

export default function MergePage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function onUploaded(incoming: Document[]) {
    setDocs((prev) => [...prev, ...incoming]);
    setOrder((prev) => [...prev, ...incoming.map((d) => d.id)]);
  }

  function toggle(id: string) {
    setOrder((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function move(id: string, dir: -1 | 1) {
    setOrder((prev) => {
      const index = prev.indexOf(id);
      const next = index + dir;
      if (index < 0 || next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[next]] = [copy[next], copy[index]];
      return copy;
    });
  }

  async function merge() {
    if (order.length < 2) return;
    setBusy(true);
    setError("");
    try {
      setJob(await api.merge(order));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Merge failed");
    } finally {
      setBusy(false);
    }
  }

  const orderedDocs = order
    .map((id) => docs.find((doc) => doc.id === id))
    .filter((doc): doc is Document => Boolean(doc));

  return (
    <div>
      <h1 className="font-serif text-4xl">Merge to PDF</h1>
      <p className="mt-2 max-w-2xl text-ink/70">
        Combine Word, PNG, JPG and other supported files in order. Each source is converted, then
        stitched into one PDF.
      </p>
      <div className="mt-8">
        <Uploader label="Add files to the packet" onUploaded={onUploaded} />
      </div>
      <DocumentList documents={docs} selected={order} onToggle={toggle} />
      {orderedDocs.length > 0 ? (
        <ol className="mt-6 border border-ink/10 bg-white">
          {orderedDocs.map((doc, index) => (
            <li key={doc.id} className="flex items-center justify-between border-t border-rule px-4 py-2 text-sm first:border-t-0">
              <span>
                {index + 1}. {doc.original_filename}
              </span>
              <span className="flex gap-2">
                <button onClick={() => move(doc.id, -1)} className="text-xs uppercase tracking-widest">
                  Up
                </button>
                <button onClick={() => move(doc.id, 1)} className="text-xs uppercase tracking-widest">
                  Down
                </button>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      <button
        onClick={merge}
        disabled={busy || order.length < 2}
        className="mt-6 bg-stamp px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-50"
      >
        {busy ? "Merging…" : "Merge to PDF"}
      </button>
      {error ? <p className="mt-3 text-sm text-stamp">{error}</p> : null}
      {job?.output_document_id ? (
        <button
          className="ml-3 mt-6 border border-ink px-4 py-2 text-sm"
          onClick={() => downloadDocument(job.output_document_id!, "merged.pdf")}
        >
          Download merged PDF
        </button>
      ) : null}
      {job?.status === "failed" ? <p className="mt-3 text-stamp">{job.error_message}</p> : null}
    </div>
  );
}
