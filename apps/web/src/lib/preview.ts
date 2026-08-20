/** How an original can be shown in the workspace without a download. */

export type PreviewMode = "image" | "pdf" | "html" | "text" | "office";

const IMAGE_EXT = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".bmp",
  ".jfif",
  ".tif",
  ".tiff",
  ".heic",
  ".heif",
]);
const TEXT_EXT = new Set([".txt", ".csv", ".rtf"]);
const OFFICE_EXT = new Set([".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".odt", ".ods", ".odp"]);

function normalizeExtension(value?: string | null): string {
  if (!value) return "";
  const name = value.trim().toLowerCase();
  if (name.includes(".")) {
    return `.${name.split(".").pop()}`;
  }
  return name.startsWith(".") ? name : `.${name}`;
}

export function previewMode(doc: { extension?: string; original_filename?: string; mime_type?: string }): PreviewMode {
  const ext = normalizeExtension(doc.extension) || normalizeExtension(doc.original_filename);
  const mime = (doc.mime_type || "").toLowerCase();
  if (ext === ".pdf" || mime === "application/pdf") return "pdf";
  if (ext === ".html" || mime === "text/html") return "html";
  if (IMAGE_EXT.has(ext) || mime.startsWith("image/")) return "image";
  if (TEXT_EXT.has(ext) || mime.startsWith("text/")) return "text";
  if (OFFICE_EXT.has(ext)) return "office";
  return "text";
}

export function parsePreviewRows(text: string): string[][] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const piped = lines.filter((line) => line.includes(" | ")).map((line) => line.split(" | ").map((cell) => cell.trim()));
  if (piped.length >= 2 && piped.every((row) => row.length === piped[0].length)) {
    return piped;
  }
  const csv = lines
    .filter((line) => !line.startsWith("#"))
    .map((line) => line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, "")));
  if (csv.length >= 2 && csv[0].length >= 2 && csv.every((row) => row.length === csv[0].length)) {
    return csv;
  }
  return [];
}
