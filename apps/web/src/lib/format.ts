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

export function prettyCategory(value: string): string {
  return value.replace(/_/g, " ");
}

export function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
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
