"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FolderOpen } from "lucide-react";
import { api, type Document } from "@/lib/api";
import { Alert, EmptyState, FeatureSection, PageHeader, SkeletonTable } from "@/components/ui";
import { DELETE_FILE_DETAIL, useConfirm } from "@/components/ConfirmDialog";
import { DocumentActions } from "@/components/DocumentActions";
import { LibraryFiltersBar } from "@/components/LibraryFilters";
import { DocumentTypeChip, FileTypeMark } from "@/components/files";
import { formatBytes, formatDate, prettyCategory } from "@/lib/format";
import {
  DEFAULT_LIBRARY_FILTERS,
  filterDocuments,
  hasActiveLibraryFilters,
  type LibraryFilters,
} from "@/lib/libraryFilters";

function DocumentMeta({ doc }: { doc: Document }) {
  return (
    <div className="doc-card-meta">
      {doc.ocr_category ? (
        <DocumentTypeChip category={doc.ocr_category} />
      ) : doc.has_ocr ? (
        <DocumentTypeChip category="other" />
      ) : null}
      {doc.has_ocr ? <span className="text-[10px] font-semibold uppercase tracking-wide text-forest">OCR</span> : null}
      <span className="capitalize">{doc.kind}</span>
      <span aria-hidden="true">·</span>
      <span>{formatBytes(doc.size_bytes)}</span>
      <span aria-hidden="true">·</span>
      <span>{formatDate(doc.created_at)}</span>
    </div>
  );
}

function SelectCheck({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <label className="inline-flex shrink-0 cursor-pointer items-center">
      <span className="sr-only">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 cursor-pointer rounded border-ink/25 text-ink accent-ink focus:ring-ink/30"
      />
    </label>
  );
}

export default function DocumentsPage() {
  const confirm = useConfirm();
  const [docs, setDocs] = useState<Document[]>([]);
  const [filters, setFilters] = useState<LibraryFilters>(DEFAULT_LIBRARY_FILTERS);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  const filteredDocs = useMemo(() => filterDocuments(docs, filters), [docs, filters]);
  const filteredIds = useMemo(() => new Set(filteredDocs.map((doc) => doc.id)), [filteredDocs]);
  const filtersActive = hasActiveLibraryFilters(filters);

  async function load() {
    try {
      setDocs(await api.documents());
      setSelected([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setSelected((prev) => prev.filter((id) => filteredIds.has(id)));
  }, [filteredIds]);

  const allSelected = filteredDocs.length > 0 && selected.length === filteredDocs.length;
  const selectedCount = selected.length;
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function toggleAll() {
    setSelected((prev) =>
      prev.length === filteredDocs.length ? [] : filteredDocs.map((doc) => doc.id)
    );
  }

  async function removeOne(id: string) {
    const doc = docs.find((item) => item.id === id);
    const name = doc?.original_filename || "this file";
    const ok = await confirm({
      title: "Delete file",
      confirmLabel: "Delete file",
      tone: "danger",
      detail: DELETE_FILE_DETAIL,
      message: (
        <>
          Remove <span className="font-semibold text-ink">{name}</span> from this workspace?
        </>
      ),
    });
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      await api.deleteDocument(id);
      setDocs((prev) => prev.filter((item) => item.id !== id));
      setSelected((prev) => prev.filter((item) => item !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete file");
    } finally {
      setBusy(false);
    }
  }

  async function removeSelected() {
    if (!selectedCount) return;
    const names = selected
      .map((id) => docs.find((doc) => doc.id === id)?.original_filename)
      .filter(Boolean) as string[];
    const preview = names.slice(0, 3);
    const more = names.length - preview.length;
    const ok = await confirm({
      title: selectedCount === 1 ? "Delete file" : `Delete ${selectedCount} files`,
      confirmLabel: selectedCount === 1 ? "Delete file" : `Delete ${selectedCount} files`,
      tone: "danger",
      detail: DELETE_FILE_DETAIL,
      message:
        selectedCount === 1 ? (
          <>
            Remove <span className="font-semibold text-ink">{names[0]}</span> from this workspace?
          </>
        ) : (
          <>
            Remove <span className="font-semibold text-ink">{selectedCount} files</span> from this workspace?
            <span className="mt-2 block text-xs text-ink/55">
              {preview.join(" · ")}
              {more > 0 ? ` · +${more} more` : ""}
            </span>
          </>
        ),
    });
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      await api.deleteDocuments(selected);
      const removed = new Set(selected);
      setDocs((prev) => prev.filter((doc) => !removed.has(doc.id)));
      setSelected([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete selected files");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Library"
        title="Library"
        description="Every original, converted PDF, and merged packet in this workspace."
        icon={FolderOpen}
        highlights={["Search & filter", "Select many", "Download", "Delete"]}
        actions={
          <Link href="/app/convert" className="btn-ink px-3 py-2 text-sm">
            Add files
          </Link>
        }
      />
      <Alert>{error}</Alert>
      {!loaded ? (
        <FeatureSection className="mt-5 sm:mt-6">
          <SkeletonTable rows={6} />
        </FeatureSection>
      ) : docs.length === 0 ? (
        <EmptyState
          title="Library is empty"
          body="Convert, merge, or extract a file and it will land here. You can open originals in the browser without downloading."
          actions={
            <>
              <Link href="/app/convert" className="btn-ink">
                Convert a file
              </Link>
              <Link href="/app/ocr" className="btn-ghost">
                Run OCR
              </Link>
            </>
          }
        />
      ) : (
        <FeatureSection className="mt-5 sm:mt-6" delay={1}>
          <div className="card overflow-hidden">
            <div className="card-head">
              <div className="min-w-0">
                <p className="card-kicker">Files</p>
                <h2 className="card-title">In this workspace</h2>
                <p className="card-desc">
                  {filtersActive
                    ? `${filteredDocs.length} of ${docs.length} ${docs.length === 1 ? "document" : "documents"} match your filters`
                    : `${docs.length} ${docs.length === 1 ? "document" : "documents"}`}
                  {selectedCount
                    ? ` · ${selectedCount} selected`
                    : filtersActive
                      ? "."
                      : " ready to open, download, or remove."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn-ghost px-3 py-1.5 text-xs sm:text-sm"
                  onClick={toggleAll}
                  disabled={busy || !filteredDocs.length}
                >
                  {allSelected ? "Clear selection" : "Select all shown"}
                </button>
                <button
                  type="button"
                  className="btn-stamp px-3 py-1.5 text-xs sm:text-sm disabled:opacity-40"
                  onClick={() => void removeSelected()}
                  disabled={busy || !selectedCount}
                >
                  {busy ? "Deleting…" : selectedCount ? `Delete ${selectedCount}` : "Delete selected"}
                </button>
              </div>
            </div>

            <LibraryFiltersBar
              docs={docs}
              filters={filters}
              onChange={setFilters}
              resultCount={filteredDocs.length}
              totalCount={docs.length}
            />

            {filteredDocs.length === 0 ? (
              <div className="px-4 py-12 text-center sm:px-5">
                <p className="font-semibold text-ink">No files match these filters</p>
                <p className="mt-1.5 text-sm text-ink/55">Try clearing a filter or broadening your search.</p>
                <button
                  type="button"
                  className="btn-ghost mt-4 px-3 py-1.5 text-sm"
                  onClick={() => setFilters({ ...DEFAULT_LIBRARY_FILTERS })}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <>
            <div className="list-mobile doc-list">
              {filteredDocs.map((doc) => {
                const active = selectedSet.has(doc.id);
                return (
                  <article key={doc.id} className={`doc-card ${active ? "bg-forest/[0.06]" : ""}`}>
                    <div className="doc-card-main">
                      <SelectCheck
                        checked={active}
                        onChange={() => toggle(doc.id)}
                        label={`Select ${doc.original_filename}`}
                      />
                      <FileTypeMark extension={doc.extension} />
                      <div className="min-w-0 flex-1">
                        <Link href={`/app/documents/${doc.id}`} className="block font-semibold leading-snug hover:underline">
                          {doc.original_filename}
                        </Link>
                        <DocumentMeta doc={doc} />
                      </div>
                    </div>
                    <DocumentActions doc={doc} onRemove={(id) => void removeOne(id)} />
                  </article>
                );
              })}
            </div>

            <div className="table-desktop table-shell">
              <table className="w-full text-left text-sm">
                <thead className="bg-rail text-paper">
                  <tr>
                    <th className="w-12 px-4 py-3">
                      <SelectCheck checked={allSelected} onChange={toggleAll} label="Select all documents" />
                    </th>
                    <th className="px-4 py-3 font-medium">File</th>
                    <th className="px-4 py-3 font-medium">Document type</th>
                    <th className="px-4 py-3 font-medium">Kind</th>
                    <th className="px-4 py-3 font-medium">Size</th>
                    <th className="px-4 py-3 font-medium">Added</th>
                    <th className="px-4 py-3 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDocs.map((doc) => {
                    const active = selectedSet.has(doc.id);
                    return (
                      <tr key={doc.id} className={`table-row ${active ? "bg-forest/[0.05]" : ""}`}>
                        <td className="px-4 py-3">
                          <SelectCheck
                            checked={active}
                            onChange={() => toggle(doc.id)}
                            label={`Select ${doc.original_filename}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <FileTypeMark extension={doc.extension} />
                            <div className="min-w-0">
                              <Link href={`/app/documents/${doc.id}`} className="block truncate font-medium hover:underline">
                                {doc.original_filename}
                              </Link>
                              {doc.has_ocr ? (
                                <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-forest">OCR</span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {doc.ocr_category ? (
                            <DocumentTypeChip category={doc.ocr_category} />
                          ) : (
                            <span className="text-ink/40">{doc.has_ocr ? prettyCategory("other") : "Not classified"}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 capitalize text-ink/70">{doc.kind}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-ink/70">{formatBytes(doc.size_bytes)}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-ink/70">{formatDate(doc.created_at)}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end">
                            <DocumentActions compact doc={doc} onRemove={(id) => void removeOne(id)} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
              </>
            )}
          </div>
        </FeatureSection>
      )}
    </div>
  );
}
