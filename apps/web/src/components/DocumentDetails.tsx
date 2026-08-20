"use client";

import type { ReactNode } from "react";
import type { Document, OcrResult } from "@/lib/api";
import { formatBytes, formatDate, pct, prettyCategory } from "@/lib/format";
import { DocumentTypeChip } from "@/components/files";

function DetailRow({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="grid gap-1 border-b border-ink/5 py-3 last:border-0 sm:grid-cols-[9rem_1fr] sm:items-start sm:gap-4">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/45">{label}</dt>
      <dd className={`text-sm text-ink ${mono ? "font-mono text-xs break-all" : ""}`}>{value}</dd>
    </div>
  );
}

export function DocumentDetailsCard({ doc, ocr }: { doc: Document; ocr?: OcrResult | null }) {
  return (
    <dl className="divide-y divide-ink/5">
      <DetailRow label="Filename" value={doc.original_filename} />
      <DetailRow label="Format" value={doc.extension || "—"} />
      <DetailRow label="MIME type" value={doc.mime_type || "—"} mono />
      <DetailRow label="Kind" value={<span className="capitalize">{doc.kind}</span>} />
      <DetailRow label="Size" value={formatBytes(doc.size_bytes)} />
      <DetailRow label="Pages" value={doc.page_count ?? "—"} />
      <DetailRow label="Added" value={formatDate(doc.created_at)} />
      <DetailRow
        label="OCR"
        value={
          doc.has_ocr ? (
            <span className="inline-flex items-center gap-2">
              <span className="text-forest">Complete</span>
              {ocr ? (
                <span className="text-ink/60">
                  · {pct(ocr.confidence)} confidence · {ocr.word_count} words
                </span>
              ) : null}
            </span>
          ) : (
            "Not run"
          )
        }
      />
      <DetailRow
        label="Document type"
        value={
          doc.ocr_category ? (
            <DocumentTypeChip category={doc.ocr_category} />
          ) : doc.has_ocr ? (
            prettyCategory("other")
          ) : (
            "Not classified"
          )
        }
      />
      {ocr ? (
        <DetailRow
          label="Type confidence"
          value={`${pct(ocr.category_confidence)} · completeness ${pct(ocr.completeness)}`}
        />
      ) : null}
      <DetailRow label="Document ID" value={doc.id} mono />
    </dl>
  );
}
