"use client";

import { useState } from "react";
import { DocumentList, Uploader } from "../Uploader";
import { api, downloadExtractedJson, type Document, type OcrResult } from "@/lib/api";
import { displayExtracted, pct, prettyCategory, rankedCategoryScores } from "@/lib/format";
import { ScanText } from "lucide-react";
import { Alert, BusyOverlay, Card, FeatureSection, PageHeader } from "@/components/ui";
import { DocumentViewer } from "@/components/DocumentViewer";
import { StepLabel } from "@/components/files";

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
      const ocr = await api.ocrResult(id);
      setResult(ocr);
      setDocs((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, has_ocr: true, ocr_category: ocr.category } : doc))
      );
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
      <PageHeader
        kicker="OCR"
        title="OCR & classification"
        description="Extract structured information from scans and office files, classify the document type, and write labeled fields plus full text into JSON."
        icon={ScanText}
        highlights={["Passports & IDs", "Invoices & receipts", "Bank statements", "Contracts & mail"]}
        steps={["Upload a document", "Extract & classify", "Copy or download JSON"]}
      />
      <FeatureSection className="desk" delay={1}>
        <div className="desk-main">
          <StepLabel n={1} label="Files" />
          <div className="mt-2">
            <Uploader label="Upload a document or image" multiple={false} onUploaded={onUploaded} />
            <DocumentList documents={docs} selected={selected} onToggle={(id) => setSelected([id])} />
          </div>
        </div>
        <aside className="file-rail panel-stack">
          <StepLabel n={2} label="Extract" />
          <Card
            kicker="Extract"
            title="Classify"
            description={selectedDoc ? selectedDoc.original_filename : "Upload a file, then extract structured JSON."}
            footer={
              <button onClick={run} disabled={busy || !selected.length} className="btn-stamp w-full">
                {busy ? "Reading…" : "Extract & categorize"}
              </button>
            }
          >
            <p className="text-sm leading-relaxed text-ink/60">
              {selectedDoc
                ? "Labeled fields, leftover text, and the full recognized page are written into JSON."
                : "Choose a file on the left, then extract."}
            </p>
            <Alert>{error}</Alert>
            {busy ? <BusyOverlay label="Reading and classifying…" /> : null}
          </Card>
          {selectedDoc ? (
            <Card kicker="Original" title={selectedDoc.original_filename} flush padding={false}>
              <DocumentViewer document={selectedDoc} className="rounded-none" />
            </Card>
          ) : null}
        </aside>
      </FeatureSection>

      {result ? (
        <FeatureSection className="section-stack-lg" delay={2}>
          <StepLabel n={3} label="Result" />
          <Card
            kicker="Document type"
            title={prettyCategory(result.category || "other")}
            description={
              <>
                {typeof result.extracted?.summary === "string" ? result.extracted.summary : prettyCategory(result.category || "other")}
                {" · "}
                Type confidence {pct(result.category_confidence)} · OCR {pct(result.confidence)} · completeness{" "}
                {pct(result.completeness)} · {result.language} · {result.word_count} words
              </>
            }
            actions={
              <>
                <button onClick={copyJson} className="btn-ghost px-3 py-1.5">
                  {copied ? "Copied" : "Copy JSON"}
                </button>
                <button
                  className="btn-ink px-3 py-1.5"
                  onClick={() =>
                    downloadExtractedJson(result.document_id, selectedDoc?.original_filename || "document.json")
                  }
                >
                  Download .json
                </button>
              </>
            }
          >
            <TypeMix scores={result.category_scores} winner={result.category} />
            <pre className="mt-4 max-h-[min(50vh,560px)] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-paper/70 p-3 text-[12px] leading-relaxed text-ink sm:p-4 sm:text-[13px] sm:whitespace-pre">
              {jsonText}
            </pre>
          </Card>

          <DocumentBody result={result} />
          {asRecords(result.extracted?.line_items).length ? (
            <Card kicker="Structure" title="Line items" flush>
              <div className="table-shell">
              <table className="w-full text-left text-sm">
                <thead className="bg-rail text-paper">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Description</th>
                    <th className="px-4 py-2.5 font-medium">Qty</th>
                    <th className="px-4 py-2.5 font-medium">Unit price</th>
                    <th className="px-4 py-2.5 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {asRecords(result.extracted?.line_items).map((item, index) => (
                    <tr key={index} className="table-row">
                      <td className="px-4 py-2.5">{String(item.description || "")}</td>
                      <td className="px-4 py-2.5">{String(item.quantity || "")}</td>
                      <td className="px-4 py-2.5">{String(item.unit_price || "—")}</td>
                      <td className="px-4 py-2.5">{String(item.amount || "")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </Card>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card kicker="Fields" title="Labeled values">
              <dl className="space-y-2 text-sm">
                {Object.entries(readableFields(result)).length === 0 ? (
                  <p className="text-ink/50">No structured fields matched this layout.</p>
                ) : (
                  Object.entries(readableFields(result)).map(([key, value]) => (
                    <Row key={key} label={key} value={formatValue(value)} />
                  ))
                )}
              </dl>
              <ContactBlock result={result} />
            </Card>
            <Card kicker="Text" title="Recognized text">
              <pre className="max-h-[360px] overflow-auto whitespace-pre-wrap text-sm leading-relaxed text-ink/80">
                {result.raw_text || "No text detected."}
              </pre>
            </Card>
          </div>
        </FeatureSection>
      ) : null}
    </div>
  );
}

function readableFields(result: OcrResult): Record<string, unknown> {
  const information = result.extracted?.information;
  const fields =
    information && typeof information === "object" && !Array.isArray(information)
      ? (information as Record<string, unknown>)
      : result.fields;
  return { "Document type": prettyCategory(result.category || "other"), ...fields };
}

function TypeMix({ scores, winner }: { scores?: Record<string, number>; winner?: string | null }) {
  const ranked = rankedCategoryScores(scores);
  if (ranked.length < 2) return null;
  const winnerLabel = winner || "other";
  return (
    <div className="flex flex-wrap gap-1.5">
      {ranked.map((row) => (
        <span
          key={row.name}
          className={`${row.name === winnerLabel ? "chip-on" : "chip-off"} inline-flex items-center gap-1.5`}
        >
          {row.label}
          <span className="tabular-nums opacity-70">{Math.round(row.share * 100)}%</span>
        </span>
      ))}
    </div>
  );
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
    <Card kicker="Contents" title="Document contents">
      <div className="space-y-4 text-sm leading-relaxed">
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
    </Card>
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