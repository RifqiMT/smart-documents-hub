"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DocumentAi } from "../../DocumentAi";
import { DocumentPractice } from "../../DocumentPractice";
import { api, downloadDocument, downloadExtractedJson, type Document, type OcrResult } from "@/lib/api";
import { displayExtracted, formatBytes, formatDate, pct, prettyCategory } from "@/lib/format";

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const [doc, setDoc] = useState<Document | null>(null);
  const [ocr, setOcr] = useState<OcrResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params.id) return;
    api
      .document(params.id)
      .then(async (item) => {
        setDoc(item);
        if (item.has_ocr) {
          setOcr(await api.ocrResult(item.id));
        }
      })
      .catch((err) => setError(err.message));
  }, [params.id]);

  if (error) return <p className="text-stamp">{error}</p>;
  if (!doc) return <p>Loading…</p>;

  return (
    <div>
      <Link href="/app/documents" className="text-sm underline">
        Back to library
      </Link>
      <h1 className="mt-4 font-serif text-4xl">{doc.original_filename}</h1>
      <p className="mt-2 text-sm text-ink/60">
        {doc.kind} · {formatBytes(doc.size_bytes)} · {formatDate(doc.created_at)}
      </p>
      <button
        className="mt-6 border border-ink px-4 py-2 text-sm"
        onClick={() => downloadDocument(doc.id, doc.original_filename)}
      >
        Download original
      </button>
      {ocr ? (
        <section className="mt-8 border border-ink/10 bg-white p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-stamp">{prettyCategory(ocr.category)}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              {typeof ocr.extracted?.summary === "string" ? ocr.extracted.summary : prettyCategory(ocr.category)}
              {" · "}
              Confidence {pct(ocr.confidence)} · completeness {pct(ocr.completeness)} · {ocr.word_count} words
            </p>
            <button
              className="border border-ink px-3 py-1.5 text-sm"
              onClick={() => downloadExtractedJson(doc.id, doc.original_filename)}
            >
              Download JSON
            </button>
          </div>
          <pre className="mt-4 max-h-96 overflow-auto whitespace-pre bg-paper/70 p-4 text-[13px]">
            {JSON.stringify(displayExtracted(ocr), null, 2)}
          </pre>
        </section>
      ) : (
        <p className="mt-6 text-sm text-ink/60">No OCR result yet. Run it from the OCR desk if the file is a scan.</p>
      )}
      <DocumentAi documentId={doc.id} filename={doc.original_filename} />
      <DocumentPractice documentId={doc.id} filename={doc.original_filename} embedded />
    </div>
  );
}
