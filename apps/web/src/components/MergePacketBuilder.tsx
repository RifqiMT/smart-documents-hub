"use client";

import { useState } from "react";
import { ArrowDownUp, ChevronDown, ChevronUp, GripVertical, Layers, Upload, X } from "lucide-react";
import type { Document } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { PreviewButton } from "@/components/DocumentViewer";
import { DocumentTypeChip, FileTypeMark } from "@/components/files";

const PACKET_FORMATS = ["PDF", "DOCX", "DOC", "XLSX", "PPTX", "PNG", "JPG"];

function PacketEmptyState() {
  return (
    <div className="packet-empty animate-rise" role="status" aria-live="polite">
      <div className="packet-empty-panel">
        <span className="packet-empty-icon" aria-hidden>
          <Layers size={22} strokeWidth={1.75} />
        </span>
        <h3 className="packet-empty-title">Build your stitch order here</h3>
        <p className="packet-empty-body">
          Upload two or more files above. Each source appears as a row you can drag or nudge into the sequence you
          need before merging.
        </p>

        <ol className="packet-empty-steps">
          <li className="packet-empty-step">
            <span className="packet-empty-step-num" aria-hidden>
              <Upload size={12} strokeWidth={2.5} />
            </span>
            <span>
              <strong className="block font-semibold text-ink">Add sources</strong>
              Word, PDF, Excel, PowerPoint, PNG, or JPEG
            </span>
          </li>
          <li className="packet-empty-step">
            <span className="packet-empty-step-num" aria-hidden>
              <ArrowDownUp size={12} strokeWidth={2.5} />
            </span>
            <span>
              <strong className="block font-semibold text-ink">Set order</strong>
              Drag rows on desktop or use the arrow controls
            </span>
          </li>
          <li className="packet-empty-step">
            <span className="packet-empty-step-num" aria-hidden>
              3
            </span>
            <span>
              <strong className="block font-semibold text-ink">Stitch packet</strong>
              One merged PDF, classified for Q&amp;A and Practice
            </span>
          </li>
        </ol>

        <div className="packet-empty-formats" aria-label="Supported formats">
          {PACKET_FORMATS.map((format) => (
            <span key={format} className="packet-empty-format">
              {format}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MergePacketBuilder({
  documents,
  order,
  onReorder,
  onMove,
  onRemove,
}: {
  documents: Document[];
  order: string[];
  onReorder: (fromIndex: number, toIndex: number) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onRemove: (id: string) => void;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const items = order
    .map((id) => documents.find((doc) => doc.id === id))
    .filter((doc): doc is Document => Boolean(doc));

  if (!items.length) {
    return <PacketEmptyState />;
  }

  return (
    <ol className="packet-list" aria-label="Merge packet order">
      {items.map((doc, index) => {
        const first = index === 0;
        const last = index === items.length - 1;
        const dragging = dragIndex === index;
        const over = overIndex === index && dragIndex !== null && dragIndex !== index;
        return (
          <li
            key={doc.id}
            draggable
            onDragStart={() => setDragIndex(index)}
            onDragOver={(event) => {
              event.preventDefault();
              setOverIndex(index);
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (dragIndex !== null && dragIndex !== index) onReorder(dragIndex, index);
              setDragIndex(null);
              setOverIndex(null);
            }}
            onDragEnd={() => {
              setDragIndex(null);
              setOverIndex(null);
            }}
            className={`packet-row ${dragging ? "packet-row-dragging" : ""} ${over ? "packet-row-over" : ""}`}
          >
            <span className="packet-grip" aria-hidden title="Drag to reorder">
              <GripVertical size={16} strokeWidth={1.75} />
            </span>
            <span className="packet-index" aria-label={`Position ${index + 1}`}>
              {index + 1}
            </span>
            <FileTypeMark extension={doc.extension} />
            <div className="packet-copy min-w-0 flex-1">
              <p className="truncate font-semibold tracking-tight">{doc.original_filename}</p>
              <p className="packet-meta mt-1">
                <DocumentTypeChip category={doc.ocr_category || (doc.has_ocr ? "other" : null)} />
                <span>
                  {doc.extension} · {formatBytes(doc.size_bytes)}
                </span>
              </p>
            </div>
            <div className="packet-actions">
              <PreviewButton document={doc} className="packet-action-ghost" />
              <button
                type="button"
                className="packet-action-icon"
                aria-label={`Move ${doc.original_filename} up`}
                disabled={first}
                onClick={() => onMove(doc.id, -1)}
              >
                <ChevronUp size={18} strokeWidth={2} />
              </button>
              <button
                type="button"
                className="packet-action-icon"
                aria-label={`Move ${doc.original_filename} down`}
                disabled={last}
                onClick={() => onMove(doc.id, 1)}
              >
                <ChevronDown size={18} strokeWidth={2} />
              </button>
              <button
                type="button"
                className="packet-action-icon packet-action-remove"
                aria-label={`Remove ${doc.original_filename} from packet`}
                onClick={() => onRemove(doc.id)}
              >
                <X size={16} strokeWidth={2} />
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function MergePacketSummary({
  count,
  totalBytes,
}: {
  count: number;
  totalBytes: number;
}) {
  if (count === 0) return null;
  return (
    <dl className="packet-summary">
      <div>
        <dt>Sources</dt>
        <dd>{count}</dd>
      </div>
      <div>
        <dt>Combined size</dt>
        <dd>{formatBytes(totalBytes)}</dd>
      </div>
      <div>
        <dt>Output</dt>
        <dd>One PDF</dd>
      </div>
    </dl>
  );
}
