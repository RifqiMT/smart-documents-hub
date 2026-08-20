"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Document } from "@/lib/api";
import { PreviewButton } from "@/components/DocumentViewer";
import { DocumentTypeChip, FileTypeMark } from "@/components/files";
import { formatBytes, prettyCategory } from "@/lib/format";

function FileRow({
  doc,
  active,
  onSelect,
  compact = false,
}: {
  doc: Document;
  active: boolean;
  onSelect: () => void;
  compact?: boolean;
}) {
  return (
    <li
      className={`file-picker-row${active ? " file-picker-row-active" : ""}${compact ? " file-picker-row-compact" : ""}`}
    >
      <button type="button" className="file-picker-select" onClick={onSelect}>
        <FileTypeMark extension={doc.extension} />
        <span className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-semibold">{doc.original_filename}</span>
          {!compact ? (
            <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink/50">
              <DocumentTypeChip category={doc.ocr_category || (doc.has_ocr ? "other" : null)} />
              <span>
                {doc.extension} · {formatBytes(doc.size_bytes)}
              </span>
            </span>
          ) : (
            <span className="mt-0.5 block truncate text-[11px] text-ink/50">
              {doc.extension} · {formatBytes(doc.size_bytes)}
              {doc.ocr_category ? ` · ${prettyCategory(doc.ocr_category)}` : ""}
            </span>
          )}
        </span>
      </button>
      <PreviewButton document={doc} className="file-picker-view" />
    </li>
  );
}

export function FilePickerRail({
  docs,
  selectedId,
  onSelect,
  label = "File in view",
}: {
  docs: Document[];
  selectedId: string;
  onSelect: (id: string) => void;
  label?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    function sync(matches: boolean) {
      setIsDesktop(matches);
      setExpanded(matches);
    }
    sync(media.matches);
    const onChange = (event: MediaQueryListEvent) => sync(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const current = docs.find((doc) => doc.id === selectedId) || docs[0];
  const open = isDesktop || expanded;
  const count = docs.length;

  function pick(id: string) {
    onSelect(id);
    if (!isDesktop) setExpanded(false);
  }

  return (
    <aside className="file-rail file-picker">
      <div className="file-picker-head">
        <div className="min-w-0">
          <p className="file-picker-kicker">{label}</p>
          <p className="file-picker-count">
            {count} {count === 1 ? "file" : "files"}
            {current && !open ? (
              <span className="text-ink/40"> · selected</span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          className="file-picker-toggle md:hidden"
          aria-expanded={open}
          aria-controls="file-picker-list"
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span>{open ? "Hide list" : "Browse"}</span>
          <ChevronDown
            size={15}
            strokeWidth={2}
            className={`transition duration-200${open ? " rotate-180" : ""}`}
            aria-hidden
          />
        </button>
      </div>

      <div className="file-picker-card">
        {!open && current ? (
          <ul className="file-picker-list" aria-label="Selected file">
            <FileRow doc={current} active compact onSelect={() => setExpanded(true)} />
          </ul>
        ) : null}

        <ul
          id="file-picker-list"
          className={`file-picker-list file-picker-list-full${open ? " file-picker-list-open" : ""}`}
          hidden={!open}
          aria-label="Library files"
        >
          {docs.map((doc) => (
            <FileRow
              key={doc.id}
              doc={doc}
              active={doc.id === selectedId}
              onSelect={() => pick(doc.id)}
            />
          ))}
        </ul>
      </div>
    </aside>
  );
}
