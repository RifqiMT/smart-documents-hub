"use client";

import Link from "next/link";
import { Download, FileText, Trash2 } from "lucide-react";
import { downloadDocument, type Document } from "@/lib/api";
import { PreviewButton } from "@/components/DocumentViewer";

export function DocumentActions({
  doc,
  onRemove,
  compact = false,
  className = "",
}: {
  doc: Document;
  onRemove: (id: string) => void;
  /** Tighter spacing for table rows */
  compact?: boolean;
  className?: string;
}) {
  const name = doc.original_filename;

  return (
    <div
      className={`doc-actions${compact ? " doc-actions-compact" : ""}${className ? ` ${className}` : ""}`}
      role="toolbar"
      aria-label={`Actions for ${name}`}
    >
      <Link href={`/app/documents/${doc.id}`} className="doc-action" title={`Open details for ${name}`}>
        <FileText size={15} strokeWidth={2} className="doc-action-icon" aria-hidden />
        <span className="doc-action-label">Details</span>
      </Link>
      <PreviewButton document={doc} variant="toolbar" title={`Preview ${name}`} />
      <button
        type="button"
        className="doc-action"
        title={`Download ${name}`}
        onClick={() => downloadDocument(doc.id, name)}
      >
        <Download size={15} strokeWidth={2} className="doc-action-icon" aria-hidden />
        <span className="doc-action-label">Download</span>
      </button>
      <button
        type="button"
        className="doc-action doc-action-danger"
        title={`Delete ${name}`}
        aria-label={`Delete ${name}`}
        onClick={() => onRemove(doc.id)}
      >
        <Trash2 size={15} strokeWidth={2} className="doc-action-icon" aria-hidden />
        <span className="doc-action-label">Delete</span>
      </button>
    </div>
  );
}
