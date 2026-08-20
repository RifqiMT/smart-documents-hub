"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { StatsDashboard, StatsDashboardSkeleton } from "@/components/StatsDashboard";
import { StatsToolbar, type StatsSectionId } from "@/components/StatsToolbar";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import { api, type StatsOverview, type StatsScope } from "@/lib/api";

export default function StatsPage() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [scope, setScope] = useState<StatsScope>("existing");
  const [activeSection, setActiveSection] = useState<StatsSectionId>("stats-overview");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(
    (nextScope: StatsScope = scope) => {
      setBusy(true);
      setError("");
      return api
        .stats(nextScope)
        .then((value) => {
          setStats(value);
          setUpdatedAt(new Date());
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Could not load statistics"))
        .finally(() => setBusy(false));
    },
    [scope]
  );

  useEffect(() => {
    void load(scope);
  }, [scope, load]);

  const periodTotal = stats
    ? stats.timeline.reduce(
        (acc, day) => acc + day.uploads + day.conversions + day.merges + day.ocr_jobs,
        0
      )
    : 0;
  const empty = stats
    ? stats.total_documents === 0 && stats.jobs.total === 0 && periodTotal === 0
    : false;
  const showDesk = Boolean(stats && !empty);

  function selectScope(next: StatsScope) {
    if (next === scope) return;
    setActiveSection("stats-overview");
    setScope(next);
  }

  function selectSection(id: StatsSectionId) {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const emptyCopy =
    scope === "deleted"
      ? {
          title: "No deleted activity",
          body: "Remove a file from the library to see its retained statistics here. Jobs from older permanent deletes also appear under Deleted.",
        }
      : {
          title: "No activity yet",
          body: "Convert, merge, or run OCR on a file. This desk will then show volume, confidence, and the mix of documents in the workspace.",
        };

  return (
    <div>
      <PageHeader
        kicker="Operations"
        title="Statistics"
        description="Volume, pipeline health, OCR quality, and library mix — switch data scope and jump sections from one bar."
        icon={BarChart3}
        highlights={["Unified toolbar", "Existing / deleted / all", "Section jump", "Health rings"]}
        actions={
          <button type="button" onClick={() => void load(scope)} disabled={busy} className="btn-ghost">
            <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
            {busy ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      <Alert>{error}</Alert>

      <div className="mt-4">
        <StatsToolbar
          scope={scope}
          counts={stats?.scope_counts}
          busy={busy}
          updatedAt={updatedAt}
          onScopeChange={selectScope}
          showSections={showDesk}
          activeSection={activeSection}
          onSectionChange={selectSection}
        />
      </div>

      {!stats ? (
        <div className="mt-5 sm:mt-6">
          <StatsDashboardSkeleton />
        </div>
      ) : empty ? (
        <EmptyState
          title={emptyCopy.title}
          body={emptyCopy.body}
          actions={
            scope === "deleted" ? undefined : (
              <>
                <Link href="/app/convert" className="btn-ink">
                  Convert a file
                </Link>
                <Link href="/app/ocr" className="btn-ghost">
                  Run OCR
                </Link>
              </>
            )
          }
        />
      ) : (
        <div className="mt-5 sm:mt-6">
          <StatsDashboard stats={stats} onActiveSectionChange={setActiveSection} />
        </div>
      )}
    </div>
  );
}
