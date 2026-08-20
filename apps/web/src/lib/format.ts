/** Display helpers for bytes, dates, percents, and extraction JSON. Formulas: docs/VARIABLES.md. */

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const CATEGORY_LABELS: Record<string, string> = {
  passport: "Passport",
  invoice: "Invoice",
  bank_statement: "Bank statement",
  receipt: "Receipt",
  business_card: "Business card",
  mail: "Mail",
  training_material: "Training material",
  id_card: "ID card",
  contract: "Contract",
  medical: "Medical",
  printed_data: "Printed data",
  other: "Other",
};

export function prettyCategory(value?: string | null): string {
  if (!value) return "";
  return CATEGORY_LABELS[value] || value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function rankedCategoryScores(
  scores: Record<string, number> | undefined,
  limit = 5
): { name: string; label: string; share: number }[] {
  return Object.entries(scores || {})
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([name, share]) => ({ name, label: prettyCategory(name), share }));
}

export function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

const DOCUMENT_KIND_LABELS: Record<string, string> = {
  original: "Original upload",
  pdf: "PDF output",
  merged_pdf: "Merged PDF",
  ocr_source: "OCR source",
  converted: "Converted file",
  removed: "Removed (historical)",
};

export function prettyDocumentKind(value?: string | null): string {
  if (!value) return "";
  return DOCUMENT_KIND_LABELS[value] || value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatCompactNumber(value: number): string {
  if (!value) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${Math.round(value / 1000)}k`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(Math.round(value));
}

export function formatDurationMs(ms: number): string {
  if (!ms) return "—";
  if (ms >= 1000) return `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)} s`;
  return `${Math.round(ms)} ms`;
}

export function formatDay(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function languageName(code: string): string {
  const names: Record<string, string> = {
    en: "English",
    id: "Indonesian",
    de: "German",
    fr: "French",
    es: "Spanish",
    it: "Italian",
    nl: "Dutch",
    pt: "Portuguese",
    zh: "Chinese",
    ja: "Japanese",
    ko: "Korean",
    ar: "Arabic",
    hi: "Hindi",
    th: "Thai",
    vi: "Vietnamese",
    ms: "Malay",
    und: "Undetermined",
  };
  return names[code] || code;
}

export function rankedCounts(record: Record<string, number>, limit = 8): { name: string; count: number }[] {
  const rows = Object.entries(record)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
  if (rows.length <= limit) return rows;
  const head = rows.slice(0, limit - 1);
  const rest = rows.slice(limit - 1).reduce((sum, row) => sum + row.count, 0);
  return [...head, { name: "Other", count: rest }];
}

export function displayExtracted(result: {
  extracted?: Record<string, unknown>;
  fields: Record<string, unknown>;
  category: string;
  language: string;
  raw_text?: string;
  entities?: unknown;
}) {
  const extracted = { ...(result.extracted || {}) } as Record<string, unknown>;
  delete extracted.text;
  delete extracted.fields;
  if (extracted.information || extracted.summary) {
    return extracted;
  }
  return {
    type: result.category.replace(/_/g, " "),
    information: result.fields,
  };
}
