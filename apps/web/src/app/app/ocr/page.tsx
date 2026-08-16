"use client";

import { useState } from "react";
import { DocumentList, Uploader } from "../Uploader";
import { api, downloadExtractedJson, type Document, type OcrResult } from "@/lib/api";
import { displayExtracted, pct, prettyCategory } from "@/lib/format";

export default function OcrPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<OcrResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  function onUploaded(incoming: Document[]) {
    setDocs((prev) => [...incoming, ...prev]);
    setSelected(incoming.slice(0, 1).map((d) => d.id));
  }

  async function run() {
    const id = selected[0];
    if (!id) return;
    setBusy(true);
    setError("");
    try {
      const job = await api.ocr(id);
      if (job.status === "failed") {
        throw new Error(job.error_message || "OCR failed");
      }
      setResult(await api.ocrResult(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR failed");
    } finally {
      setBusy(false);
    }
  }

  const jsonText = result ? JSON.stringify(displayExtracted(result), null, 2) : "";
  const selectedDoc = docs.find((doc) => doc.id === selected[0]);

  async function copyJson() {
    if (!jsonText) return;
    await navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div>
      <h1 className="font-serif text-4xl">OCR & classification</h1>
      <p className="mt-2 max-w-2xl text-ink/70">
        Extract structured information from any document — passports, invoices, statements,
        receipts, cards, mail, contracts, medical notes, training material, and other files.
        Labeled fields, sections, lists, unlabeled leftover text, and the full recognized
        text are written into the JSON so the imported file is documented end to end.
      </p>
      <div className="mt-8">
        <Uploader label="Upload a document or image" multiple={false} onUploaded={onUploaded} />
      </div>
      <DocumentList documents={docs} selected={selected} onToggle={(id) => setSelected([id])} />
      <button
        onClick={run}
        disabled={busy || !selected.length}
        className="mt-6 bg-stamp px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-50"
      >
        {busy ? "Reading…" : "Extract & categorize"}
      </button>
      {error ? <p className="mt-3 text-sm text-stamp">{error}</p> : null}

      {result ? (
        <div className="mt-10 space-y-6">
          <section className="border border-ink/10 bg-white p-5">
            <p className="text-xs uppercase tracking-[0.2em] text-stamp">{prettyCategory(result.category)}</p>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-serif text-3xl">Extracted JSON</h2>
              <div className="flex gap-2">
                <button onClick={copyJson} className="border border-ink px-3 py-1.5 text-sm">
                  {copied ? "Copied" : "Copy JSON"}
                </button>
                <button
                  className="bg-ink px-3 py-1.5 text-sm text-paper"
                  onClick={() =>
                    downloadExtractedJson(result.document_id, selectedDoc?.original_filename || "document.json")
                  }
                >
                  Download .json
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm text-ink/60">
              {typeof result.extracted?.summary === "string" ? result.extracted.summary : prettyCategory(result.category)}
              {" · "}
              Confidence {pct(result.confidence)} · completeness {pct(result.completeness)} · {result.language} ·{" "}
              {result.word_count} words
            </p>
            <pre className="mt-4 max-h-[560px] overflow-auto whitespace-pre bg-paper/70 p-4 text-[13px] leading-relaxed text-ink">
              {jsonText}
            </pre>
          </section>

          <DocumentBody result={result} />

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="border border-ink/10 bg-white p-5">
              <h3 className="font-serif text-2xl">Fields</h3>
              <dl className="mt-3 space-y-2 text-sm">
                {Object.entries(readableFields(result)).length === 0 ? (
                  <p className="text-ink/50">No structured fields matched this layout.</p>
                ) : (
                  Object.entries(readableFields(result)).map(([key, value]) => (
                    <Row key={key} label={key} value={formatValue(value)} />
                  ))
                )}
              </dl>
              <ContactBlock result={result} />
            </section>
            <section className="border border-ink/10 bg-white p-5">
              <h3 className="font-serif text-2xl">Recognized text</h3>
              <pre className="mt-4 max-h-[360px] overflow-auto whitespace-pre-wrap text-sm leading-relaxed text-ink/80">
                {result.raw_text || "No text detected."}
              </pre>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function readableFields(result: OcrResult): Record<string, unknown> {
  const information = result.extracted?.information;
  if (information && typeof information === "object" && !Array.isArray(information)) {
    return information as Record<string, unknown>;
  }
  return result.fields;
}

function asRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? (value.filter((item) => item && typeof item === "object") as Record<string, unknown>[])
    : [];
}

function DocumentBody({ result }: { result: OcrResult }) {
  const contents = asRecords(result.extracted?.contents);
  const lists = asRecords(result.extracted?.lists);
  const unlabeled = Array.isArray(result.extracted?.unlabeled)
    ? result.extracted.unlabeled.map(String).filter(Boolean)
    : [];
  if (!contents.length && !lists.length && !unlabeled.length) return null;
  return (
    <section className="border border-ink/10 bg-white p-5">
      <h3 className="font-serif text-2xl">Document contents</h3>
      <div className="mt-4 space-y-4 text-sm leading-relaxed">
        {contents.map((section, index) => (
          <article key={`${section.heading}-${index}`}>
            {section.heading ? <h4 className="font-medium">{String(section.heading)}</h4> : null}
            <p className="mt-1 text-ink/80">{String(section.text || "")}</p>
          </article>
        ))}
        {lists.map((list, index) => (
          <article key={`${list.heading}-${index}`}>
            {list.heading ? <h4 className="font-medium">{String(list.heading)}</h4> : null}
            <ul className="mt-1 list-disc space-y-1 pl-5 text-ink/80">
              {(Array.isArray(list.items) ? list.items : []).map((item, itemIndex) => (
                <li key={itemIndex}>{String(item)}</li>
              ))}
            </ul>
          </article>
        ))}
        {unlabeled.length ? (
          <article>
            <h4 className="font-medium">Other text</h4>
            <div className="mt-1 space-y-2 text-ink/80">
              {unlabeled.map((item, index) => (
                <p key={index}>{item}</p>
              ))}
            </div>
          </article>
        ) : null}
      </div>
    </section>
  );
}

function ContactBlock({ result }: { result: OcrResult }) {
  const contacts = result.extracted?.contacts;
  if (!contacts || typeof contacts !== "object" || Array.isArray(contacts)) return null;
  const rows = Object.entries(contacts as Record<string, unknown>).filter(([, value]) =>
    Array.isArray(value) ? value.length : Boolean(value)
  );
  if (!rows.length) return null;
  return (
    <dl className="mt-5 space-y-2 border-t border-rule/80 pt-4 text-sm">
      {rows.map(([key, value]) => (
        <Row key={key} label={key} value={formatValue(value)} />
      ))}
    </dl>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-rule/80 py-1">
      <dt className="text-ink/50">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value);
}