import type { Document } from "@/lib/api";
import { prettyCategory } from "@/lib/format";

export type LibrarySort = "newest" | "oldest" | "name_asc" | "name_desc" | "size_desc" | "size_asc";

export type LibraryOcrFilter = "all" | "yes" | "no";

export type LibraryFilters = {
  query: string;
  kind: string;
  format: string;
  category: string;
  ocr: LibraryOcrFilter;
  sort: LibrarySort;
};

export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = {
  query: "",
  kind: "all",
  format: "all",
  category: "all",
  ocr: "all",
  sort: "newest",
};

const KIND_LABELS: Record<string, string> = {
  original: "Original",
  pdf: "PDF",
  merged_pdf: "Merged packet",
  ocr_source: "OCR source",
  converted: "Converted",
};

export const SORT_LABELS: Record<LibrarySort, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  name_asc: "Name A–Z",
  name_desc: "Name Z–A",
  size_desc: "Largest first",
  size_asc: "Smallest first",
};

export function documentCategoryKey(doc: Document): string | null {
  if (doc.ocr_category) return doc.ocr_category;
  if (doc.has_ocr) return "other";
  return null;
}

export function kindLabel(kind: string): string {
  return KIND_LABELS[kind] || kind.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatLabel(extension?: string | null): string {
  const ext = (extension || "").replace(/^\./, "").toUpperCase();
  return ext || "Unknown";
}

export function documentFormatKey(doc: Document): string {
  const ext = (doc.extension || "").toLowerCase();
  return ext.startsWith(".") ? ext : ext ? `.${ext}` : "";
}

export function libraryFilterOptions(docs: Document[]) {
  const kinds = new Set<string>();
  const formats = new Set<string>();
  const categories = new Set<string>();
  let hasUnclassified = false;

  for (const doc of docs) {
    kinds.add(doc.kind);
    const format = documentFormatKey(doc);
    if (format) formats.add(format);
    const key = documentCategoryKey(doc);
    if (key) categories.add(key);
    else hasUnclassified = true;
  }

  return {
    kinds: Array.from(kinds).sort((left, right) => kindLabel(left).localeCompare(kindLabel(right))),
    formats: Array.from(formats).sort((left, right) => formatLabel(left).localeCompare(formatLabel(right))),
    categories: Array.from(categories).sort((left, right) =>
      prettyCategory(left).localeCompare(prettyCategory(right))
    ),
    hasUnclassified,
  };
}

export function hasActiveLibraryFilters(filters: LibraryFilters): boolean {
  return filters.query.trim().length > 0 || activeLibraryFilterCount(filters) > 0;
}

/** Count of non-default facet filters (excludes free-text query). */
export function activeLibraryFilterCount(filters: LibraryFilters): number {
  let count = 0;
  if (filters.kind !== "all") count += 1;
  if (filters.format !== "all") count += 1;
  if (filters.category !== "all") count += 1;
  if (filters.ocr !== "all") count += 1;
  if (filters.sort !== "newest") count += 1;
  return count;
}

export type LibraryFilterChip = { key: keyof LibraryFilters; label: string };

/** Compact labels for active facets — used as removable summary pills on small screens. */
export function summarizeActiveLibraryFilters(filters: LibraryFilters): LibraryFilterChip[] {
  const chips: LibraryFilterChip[] = [];
  if (filters.kind !== "all") chips.push({ key: "kind", label: kindLabel(filters.kind) });
  if (filters.format !== "all") chips.push({ key: "format", label: formatLabel(filters.format) });
  if (filters.category === "unclassified") chips.push({ key: "category", label: "Not classified" });
  else if (filters.category !== "all") chips.push({ key: "category", label: prettyCategory(filters.category) });
  if (filters.ocr === "yes") chips.push({ key: "ocr", label: "With OCR" });
  else if (filters.ocr === "no") chips.push({ key: "ocr", label: "No OCR" });
  if (filters.sort !== "newest") chips.push({ key: "sort", label: SORT_LABELS[filters.sort] });
  return chips;
}

function sortDocuments(docs: Document[], sort: LibrarySort): Document[] {
  const copy = [...docs];
  switch (sort) {
    case "oldest":
      return copy.sort((left, right) => +new Date(left.created_at) - +new Date(right.created_at));
    case "name_asc":
      return copy.sort((left, right) => left.original_filename.localeCompare(right.original_filename));
    case "name_desc":
      return copy.sort((left, right) => right.original_filename.localeCompare(left.original_filename));
    case "size_desc":
      return copy.sort((left, right) => right.size_bytes - left.size_bytes);
    case "size_asc":
      return copy.sort((left, right) => left.size_bytes - right.size_bytes);
    case "newest":
    default:
      return copy.sort((left, right) => +new Date(right.created_at) - +new Date(left.created_at));
  }
}

export function filterDocuments(docs: Document[], filters: LibraryFilters): Document[] {
  const query = filters.query.trim().toLowerCase();
  let result = docs;

  if (query) {
    result = result.filter((doc) => {
      const haystack = [
        doc.original_filename,
        doc.filename,
        doc.extension,
        doc.kind,
        doc.ocr_category ? prettyCategory(doc.ocr_category) : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }

  if (filters.kind !== "all") {
    result = result.filter((doc) => doc.kind === filters.kind);
  }

  if (filters.format !== "all") {
    result = result.filter((doc) => documentFormatKey(doc) === filters.format);
  }

  if (filters.category === "unclassified") {
    result = result.filter((doc) => !documentCategoryKey(doc));
  } else if (filters.category !== "all") {
    result = result.filter((doc) => documentCategoryKey(doc) === filters.category);
  }

  if (filters.ocr === "yes") {
    result = result.filter((doc) => doc.has_ocr);
  } else if (filters.ocr === "no") {
    result = result.filter((doc) => !doc.has_ocr);
  }

  return sortDocuments(result, filters.sort);
}
