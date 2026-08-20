"use client";

import { prettyCategory } from "@/lib/format";

function fileLabel(extension?: string | null): string {
  const ext = (extension || "").replace(".", "").toUpperCase();
  return ext.slice(0, 4) || "FILE";
}

export function FileTypeMark({ extension }: { extension?: string | null }) {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paper text-[9px] font-bold tracking-wide text-ink/70 ring-1 ring-ink/10">
      {fileLabel(extension)}
    </span>
  );
}

export function DocumentTypeChip({ category }: { category?: string | null }) {
  const label = prettyCategory(category);
  if (!label) return null;
  return (
    <span
      title={label}
      className="inline-flex max-w-full items-center truncate rounded-full bg-forest/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-forest ring-1 ring-forest/15 whitespace-nowrap"
    >
      {label}
    </span>
  );
}

export function StepLabel({ n, label }: { n: number; label: string }) {
  return (
    <div className="mt-6 flex items-center gap-3 first:mt-0">
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-paper shadow-soft">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/45">{label}</p>
        <span className="mt-1.5 block h-px w-full max-w-[12rem] bg-gradient-to-r from-ink/20 to-transparent" />
      </div>
    </div>
  );
}
