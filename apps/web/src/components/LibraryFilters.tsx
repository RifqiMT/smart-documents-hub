"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import type { Document } from "@/lib/api";
import {
  DEFAULT_LIBRARY_FILTERS,
  SORT_LABELS,
  activeLibraryFilterCount,
  formatLabel,
  hasActiveLibraryFilters,
  kindLabel,
  libraryFilterOptions,
  summarizeActiveLibraryFilters,
  type LibraryFilters,
  type LibraryOcrFilter,
  type LibrarySort,
} from "@/lib/libraryFilters";
import { prettyCategory } from "@/lib/format";

function FilterField({
  label,
  value,
  active,
  onChange,
  children,
  compact = false,
}: {
  label: string;
  value: string;
  active?: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
  compact?: boolean;
}) {
  const id = useId();
  return (
    <label
      className={`library-filter-field${compact ? " library-filter-field-compact" : ""}${active ? " library-filter-field-active" : ""}`}
      htmlFor={id}
    >
      <span className="library-filter-field-label">{label}</span>
      <select
        id={id}
        className="library-filter-field-select"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </label>
  );
}

function FilterFields({
  filters,
  options,
  showType,
  onPatch,
  compact = false,
}: {
  filters: LibraryFilters;
  options: ReturnType<typeof libraryFilterOptions>;
  showType: boolean;
  onPatch: (partial: Partial<LibraryFilters>) => void;
  compact?: boolean;
}) {
  return (
    <>
      <FilterField
        compact={compact}
        label="Kind"
        value={filters.kind}
        active={filters.kind !== "all"}
        onChange={(kind) => onPatch({ kind })}
      >
        <option value="all">All kinds</option>
        {options.kinds.map((kind) => (
          <option key={kind} value={kind}>
            {kindLabel(kind)}
          </option>
        ))}
      </FilterField>

      {options.formats.length > 0 ? (
        <FilterField
          compact={compact}
          label="Format"
          value={filters.format}
          active={filters.format !== "all"}
          onChange={(format) => onPatch({ format })}
        >
          <option value="all">All formats</option>
          {options.formats.map((format) => (
            <option key={format} value={format}>
              {formatLabel(format)}
            </option>
          ))}
        </FilterField>
      ) : null}

      {showType ? (
        <FilterField
          compact={compact}
          label="Type"
          value={filters.category}
          active={filters.category !== "all"}
          onChange={(category) => onPatch({ category })}
        >
          <option value="all">All types</option>
          {options.hasUnclassified ? <option value="unclassified">Not classified</option> : null}
          {options.categories.map((category) => (
            <option key={category} value={category}>
              {prettyCategory(category)}
            </option>
          ))}
        </FilterField>
      ) : null}

      <FilterField
        compact={compact}
        label="OCR"
        value={filters.ocr}
        active={filters.ocr !== "all"}
        onChange={(ocr) => onPatch({ ocr: ocr as LibraryOcrFilter })}
      >
        <option value="all">All OCR</option>
        <option value="yes">With OCR</option>
        <option value="no">No OCR</option>
      </FilterField>

      <FilterField
        compact={compact}
        label="Sort"
        value={filters.sort}
        active={filters.sort !== "newest"}
        onChange={(sort) => onPatch({ sort: sort as LibrarySort })}
      >
        {(Object.keys(SORT_LABELS) as LibrarySort[]).map((key) => (
          <option key={key} value={key}>
            {SORT_LABELS[key]}
          </option>
        ))}
      </FilterField>
    </>
  );
}

export function LibraryFiltersBar({
  docs,
  filters,
  onChange,
}: {
  docs: Document[];
  filters: LibraryFilters;
  onChange: (next: LibraryFilters) => void;
  resultCount?: number;
  totalCount?: number;
}) {
  const options = libraryFilterOptions(docs);
  const active = hasActiveLibraryFilters(filters);
  const facetCount = activeLibraryFilterCount(filters);
  const summary = summarizeActiveLibraryFilters(filters);
  const showType = options.categories.length > 0 || options.hasUnclassified;
  const [open, setOpen] = useState(facetCount > 0);

  useEffect(() => {
    if (facetCount > 0) setOpen(true);
  }, [facetCount]);

  function patch(partial: Partial<LibraryFilters>) {
    onChange({ ...filters, ...partial });
  }

  function clearAll() {
    onChange({ ...DEFAULT_LIBRARY_FILTERS });
    setOpen(false);
  }

  function clearFacet(key: keyof LibraryFilters) {
    const defaults = DEFAULT_LIBRARY_FILTERS;
    patch({ [key]: defaults[key] } as Partial<LibraryFilters>);
  }

  return (
    <div className="library-filters">
      <div className="library-filters-toolbar">
        <label className="library-search">
          <Search size={16} strokeWidth={2} className="library-search-icon" aria-hidden />
          <span className="sr-only">Search files</span>
          <input
            type="search"
            value={filters.query}
            placeholder="Search files…"
            className="library-search-input"
            onChange={(event) => patch({ query: event.target.value })}
          />
          {filters.query ? (
            <button
              type="button"
              className="library-search-clear"
              aria-label="Clear search"
              onClick={() => patch({ query: "" })}
            >
              <X size={14} strokeWidth={2} />
            </button>
          ) : null}
        </label>

        <div className="library-filters-desktop-inline">
          <FilterFields compact filters={filters} options={options} showType={showType} onPatch={patch} />
          {active ? (
            <button type="button" className="library-filter-reset" onClick={clearAll}>
              Clear
            </button>
          ) : null}
        </div>

        <button
          type="button"
          className={`library-filters-toggle${open || facetCount > 0 ? " library-filters-toggle-active" : ""}`}
          aria-expanded={open}
          aria-controls="library-filters-panel"
          onClick={() => setOpen((prev) => !prev)}
        >
          <SlidersHorizontal size={15} strokeWidth={2} aria-hidden />
          <span className="library-filters-toggle-label">Filters</span>
          {facetCount > 0 ? <span className="library-filters-badge">{facetCount}</span> : null}
          <ChevronDown
            size={15}
            strokeWidth={2}
            className={`library-filters-chevron${open ? " library-filters-chevron-open" : ""}`}
            aria-hidden
          />
        </button>
      </div>

      {summary.length > 0 && !open ? (
        <div className="library-filter-summary" aria-label="Active filters">
          {summary.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="library-filter-pill"
              onClick={() => clearFacet(chip.key)}
              title={`Clear ${chip.label}`}
            >
              <span>{chip.label}</span>
              <X size={12} strokeWidth={2.5} aria-hidden />
            </button>
          ))}
          <button type="button" className="library-filter-reset" onClick={clearAll}>
            Clear all
          </button>
        </div>
      ) : null}

      <div
        id="library-filters-panel"
        className={`library-filters-panel${open ? " library-filters-panel-open" : ""}`}
        hidden={!open}
      >
        <div className="library-filters-grid">
          <FilterFields filters={filters} options={options} showType={showType} onPatch={patch} />
        </div>
        {active ? (
          <div className="library-filters-panel-foot">
            <button type="button" className="library-filter-reset" onClick={clearAll}>
              Clear all filters
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
