"use client";

import type { StatsScope } from "@/lib/api";

export const STATS_SECTIONS = [
  { id: "stats-overview", label: "Overview" },
  { id: "stats-activity", label: "Activity" },
  { id: "stats-pipeline", label: "Pipeline" },
  { id: "stats-quality", label: "Quality" },
  { id: "stats-library", label: "Library" },
] as const;

export type StatsSectionId = (typeof STATS_SECTIONS)[number]["id"];

const SCOPE_OPTIONS: { id: StatsScope; label: string; hint: string }[] = [
  { id: "existing", label: "Existing", hint: "Active library" },
  { id: "deleted", label: "Deleted", hint: "Removed files" },
  { id: "all", label: "All", hint: "Full workspace" },
];

export function StatsToolbar({
  scope,
  counts,
  busy,
  updatedAt,
  onScopeChange,
  activeSection,
  showSections,
  onSectionChange,
}: {
  scope: StatsScope;
  counts?: { existing: number; deleted: number; all: number } | null;
  busy?: boolean;
  updatedAt?: Date | null;
  onScopeChange: (scope: StatsScope) => void;
  activeSection?: StatsSectionId;
  showSections?: boolean;
  onSectionChange?: (id: StatsSectionId) => void;
}) {
  const hint = SCOPE_OPTIONS.find((item) => item.id === scope)?.hint;
  const updatedLabel = updatedAt
    ? updatedAt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div className="stats-toolbar" role="region" aria-label="Statistics controls">
      <div className="stats-toolbar-shell">
        <div className="stats-toolbar-scope" role="tablist" aria-label="Data scope">
          {SCOPE_OPTIONS.map((option) => {
            const active = scope === option.id;
            const count = counts?.[option.id];
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={busy}
                title={option.hint}
                onClick={() => onScopeChange(option.id)}
                className={`stats-scope-btn ${active ? "stats-scope-btn-on" : ""}`}
              >
                <span className="stats-scope-btn-label">{option.label}</span>
                {count != null ? <span className="stats-scope-btn-count">{count}</span> : null}
              </button>
            );
          })}
        </div>

        {showSections ? (
          <>
            <div className="stats-toolbar-divider" aria-hidden="true" />
            <nav className="stats-toolbar-tabs" role="tablist" aria-label="Statistics sections">
              {STATS_SECTIONS.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSectionChange?.(item.id)}
                    className={`stats-section-tab ${active ? "stats-section-tab-on" : ""}`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </>
        ) : null}

        <div className="stats-toolbar-aside">
          <span className="stats-toolbar-status">{hint}</span>
          {updatedLabel ? <span className="stats-toolbar-clock">{updatedLabel}</span> : null}
        </div>
      </div>
    </div>
  );
}
