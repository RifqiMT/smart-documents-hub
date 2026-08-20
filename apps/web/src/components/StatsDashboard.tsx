"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  CheckCircle2,
  FileStack,
  HardDrive,
  MessageSquare,
  ScanText,
  Sparkles,
  Type,
  Workflow,
} from "lucide-react";
import { Card, FeatureSection } from "@/components/ui";
import { STATS_SECTIONS, type StatsSectionId } from "@/components/StatsToolbar";
import type { StatsOverview } from "@/lib/api";
import {
  formatBytes,
  formatCompactNumber,
  formatDay,
  formatDurationMs,
  languageName,
  pct,
  prettyCategory,
  prettyDocumentKind,
  rankedCounts,
} from "@/lib/format";

const SERIES = [
  { key: "uploads" as const, label: "Uploads", color: "#1A1714" },
  { key: "conversions" as const, label: "Conversions", color: "#9B2C2C" },
  { key: "merges" as const, label: "Merges", color: "#1F4D3A" },
  { key: "ocr_jobs" as const, label: "OCR", color: "#7C5A2B" },
] as const;

const BUCKETS = [
  { key: "high", label: "High · 80%+", tone: "#1F4D3A" },
  { key: "medium", label: "Medium · 50–79%", tone: "#7C5A2B" },
  { key: "low", label: "Low · under 50%", tone: "#9B2C2C" },
] as const;

export function StatsDashboard({
  stats,
  onActiveSectionChange,
}: {
  stats: StatsOverview;
  onActiveSectionChange?: (id: StatsSectionId) => void;
}) {
  const [visible, setVisible] = useState<Record<(typeof SERIES)[number]["key"], boolean>>({
    uploads: true,
    conversions: true,
    merges: true,
    ocr_jobs: true,
  });

  const period = useMemo(() => {
    const empty = { uploads: 0, conversions: 0, merges: 0, ocr_jobs: 0 };
    return (stats.timeline || []).reduce(
      (acc, day) => ({
        uploads: acc.uploads + day.uploads,
        conversions: acc.conversions + day.conversions,
        merges: acc.merges + day.merges,
        ocr_jobs: acc.ocr_jobs + day.ocr_jobs,
      }),
      empty
    );
  }, [stats.timeline]);

  const timeline = useMemo(
    () =>
      (stats.timeline || []).map((day) => ({
        ...day,
        label: formatDay(day.date),
        total: day.uploads + day.conversions + day.merges + day.ocr_jobs,
      })),
    [stats.timeline]
  );

  const ocrTotal =
    (stats.confidence_buckets.high || 0) +
    (stats.confidence_buckets.medium || 0) +
    (stats.confidence_buckets.low || 0);

  const typeData = rankedCounts(stats.file_types, 8).map((row) => ({
    ...row,
    name: row.name === "Other" ? "Other" : row.name.replace(/^\./, "").toUpperCase() || "Unknown",
  }));
  const langData = rankedCounts(stats.languages, 6).map((row) => ({
    ...row,
    name: languageName(row.name),
  }));
  const kindData = rankedCounts(stats.library?.kinds || {}, 6).map((row) => ({
    ...row,
    name: prettyDocumentKind(row.name),
  }));
  const entityData = (stats.top_entity_types || []).slice(0, 8);

  const fieldMax = Math.max(1, ...stats.top_fields.map((row) => row.count));
  const entityMax = Math.max(1, ...entityData.map((row) => row.count));
  const periodTotal = period.uploads + period.conversions + period.merges + period.ocr_jobs;

  useEffect(() => {
    const nodes = STATS_SECTIONS.map((item) => document.getElementById(item.id)).filter(Boolean) as HTMLElement[];
    if (!nodes.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const top = visibleEntries[0]?.target.id as StatsSectionId | undefined;
        if (top && STATS_SECTIONS.some((item) => item.id === top)) {
          onActiveSectionChange?.(top);
        }
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.1, 0.25, 0.5] }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [onActiveSectionChange]);

  function toggle(key: (typeof SERIES)[number]["key"]) {
    setVisible((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  }

  return (
    <div className="stats-desk">
      <section id="stats-overview" className="stats-section">
        <div className="stats-section-head">
          <h2 className="stats-section-title">Overview</h2>
          <span className="stats-section-rule" />
        </div>

        <div className="stats-hero">
          <HeroCard
            featured
            label="Library"
            value={stats.total_documents}
            hint={`${stats.total_pdfs} PDF · ${formatBytes(stats.total_storage_bytes)} stored`}
            icon={FileStack}
            iconClass="bg-stamp/10 text-stamp ring-stamp/15"
          />
          <HeroCard
            label="Job success"
            value={stats.jobs.total ? pct(stats.jobs.success_rate) : "—"}
            hint={
              stats.jobs.total
                ? `${stats.jobs.completed} completed · ${stats.jobs.failed} failed`
                : "Pipeline metrics appear after the first job"
            }
            icon={CheckCircle2}
            iconClass="bg-forest/10 text-forest ring-forest/15"
          />
          <HeroCard
            label="OCR coverage"
            value={stats.library.with_ocr ? pct(stats.library.ocr_coverage) : "—"}
            hint={
              ocrTotal
                ? `${pct(stats.avg_ocr_confidence)} avg confidence · ${pct(stats.avg_completeness)} complete`
                : `${stats.library.with_ocr} of ${stats.total_documents} indexed`
            }
            icon={ScanText}
            iconClass="bg-stamp/10 text-stamp ring-stamp/15"
          />
          <HeroCard
            label="Text captured"
            value={stats.ocr_volume.total_words ? formatCompactNumber(stats.ocr_volume.total_words) : "—"}
            hint={
              stats.library.total_pages
                ? `${stats.library.total_pages} pages · ${formatCompactNumber(stats.ocr_volume.total_chars)} chars`
                : "Word and character totals from OCR"
            }
            icon={Type}
            iconClass="bg-ink/5 text-ink ring-ink/10"
          />
        </div>

        <div className="stats-kpi-row">
          <KpiTile label="Total jobs" value={String(stats.jobs.total)} hint={formatDurationMs(stats.avg_processing_ms)} />
          <KpiTile label="14-day activity" value={String(periodTotal)} hint={`${period.ocr_jobs} OCR this period`} />
          <KpiTile
            label="Avg processing"
            value={formatDurationMs(stats.avg_processing_ms)}
            hint={`${stats.jobs.convert} convert · ${stats.jobs.merge} merge`}
          />
          <KpiTile label="Avg file size" value={formatBytes(stats.library.avg_size_bytes)} hint={`${stats.library.total_pages || 0} pages indexed`} />
        </div>
      </section>

      <section id="stats-activity" className="stats-section">
        <div className="stats-section-head">
          <h2 className="stats-section-title">Activity</h2>
          <span className="stats-section-rule" />
        </div>

        <div className="stats-bento">
          <div className="stats-bento-main">
            <FeatureSection>
              <Card
                accent
                kicker="Workspace pulse"
                title="Last 14 days"
                description={
                  periodTotal
                    ? `${period.uploads} uploads · ${period.conversions} conversions · ${period.merges} merges · ${period.ocr_jobs} OCR`
                    : "No jobs recorded in this window yet."
                }
                actions={
                  <div className="flex flex-wrap gap-2">
                    {SERIES.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggle(item.key)}
                        className={`series-chip ${visible[item.key] ? "series-chip-on" : "series-chip-off"}`}
                        style={{ ["--series" as never]: item.color } as CSSProperties}
                      >
                        <span className="series-chip-dot" aria-hidden="true" />
                        <span className="series-chip-label">{item.label}</span>
                        <span className="series-chip-value">{period[item.key]}</span>
                      </button>
                    ))}
                  </div>
                }
                footer={
                  <div className="stats-summary-row">
                    {SERIES.map((item) => (
                      <span key={item.key} className="stats-summary-pill">
                        <span className="stats-summary-dot" style={{ backgroundColor: item.color }} />
                        {item.label}
                        <span className="tabular-nums text-muted">{period[item.key]}</span>
                      </span>
                    ))}
                  </div>
                }
              >
                <div className="stats-chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={timeline} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                      <defs>
                        {SERIES.map((item) => (
                          <linearGradient key={item.key} id={`stats-fill-${item.key}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={item.color} stopOpacity={0.22} />
                            <stop offset="100%" stopColor={item.color} stopOpacity={0.02} />
                          </linearGradient>
                        ))}
                      </defs>
                      <CartesianGrid stroke="#E5D9C6" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5C564E" }} interval="preserveStartEnd" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5C564E" }} width={28} />
                      <Tooltip content={<DeskTooltip />} />
                      {SERIES.map((item) =>
                        visible[item.key] ? (
                          <Area
                            key={item.key}
                            type="monotone"
                            dataKey={item.key}
                            name={item.label}
                            stroke={item.color}
                            strokeWidth={2}
                            fill={`url(#stats-fill-${item.key})`}
                            dot={false}
                            activeDot={{ r: 4, strokeWidth: 0, fill: item.color }}
                          />
                        ) : null
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </FeatureSection>
          </div>

          <div className="stats-bento-side">
            <FeatureSection delay={1}>
              <Card kicker="Health" title="At a glance" description="Success, coverage, and extraction quality." className="h-full">
                <div className="stats-health-panel">
                  <div className="stats-health-grid">
                    <RingGauge
                      value={stats.jobs.success_rate}
                      label="Job success"
                      tone="#1F4D3A"
                      display={stats.jobs.total ? pct(stats.jobs.success_rate) : "—"}
                    />
                    <RingGauge
                      value={stats.library.ocr_coverage}
                      label="OCR indexed"
                      tone="#9B2C2C"
                      display={stats.library.with_ocr ? pct(stats.library.ocr_coverage) : "—"}
                    />
                    <RingGauge
                      value={ocrTotal ? stats.avg_completeness : 0}
                      label="Completeness"
                      tone="#7C5A2B"
                      display={ocrTotal ? pct(stats.avg_completeness) : "—"}
                    />
                  </div>
                  <div className="mt-5 border-t border-rule pt-4">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <MiniStat icon={Workflow} label="Jobs" value={stats.jobs.total} />
                      <MiniStat icon={HardDrive} label="Storage" value={formatBytes(stats.total_storage_bytes)} />
                      <MiniStat icon={BookOpen} label="Pages" value={stats.library.total_pages || "—"} />
                      <MiniStat icon={ScanText} label="OCR runs" value={stats.total_ocr_jobs} />
                    </div>
                  </div>
                </div>
              </Card>
            </FeatureSection>
          </div>
        </div>
      </section>

      <section id="stats-pipeline" className="stats-section">
        <div className="stats-section-head">
          <h2 className="stats-section-title">Pipeline & engagement</h2>
          <span className="stats-section-rule" />
        </div>

        <div className="stats-bento">
          <div className="stats-bento-half">
            <DistributionInsightPanel
              kicker="Pipeline"
              title="Job performance"
              emptyHint="Run convert, merge, or OCR to populate job metrics."
              breakdownTab="By type"
              breakdownDescription="See volume and average duration for each job type."
              overallDescription="See one combined picture of pipeline volume and outcomes."
              unitLabel="job"
              shareLabel="Share of jobs"
              splitTitle="How jobs are split by type"
              legend={
                <>
                  <span>
                    <strong>Job type</strong> — convert, merge, or OCR
                  </span>
                  <span className="stats-quality-legend-sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong>Duration</strong> — average time for that type
                  </span>
                </>
              }
              items={[
                {
                  id: "convert",
                  name: "Convert",
                  count: stats.jobs.convert,
                  tone: "#9B2C2C",
                  note: `Avg ${formatDurationMs(stats.jobs.avg_convert_ms)}`,
                },
                {
                  id: "merge",
                  name: "Merge",
                  count: stats.jobs.merge,
                  tone: "#1F4D3A",
                  note: `Avg ${formatDurationMs(stats.jobs.avg_merge_ms)}`,
                },
                {
                  id: "ocr",
                  name: "OCR",
                  count: stats.jobs.ocr,
                  tone: "#7C5A2B",
                  note: `Avg ${formatDurationMs(stats.jobs.avg_ocr_ms)}`,
                },
              ]}
              total={stats.jobs.total}
              overallExtras={
                stats.jobs.total ? (
                  <>
                    <div className="stats-quality-overall-metrics">
                      <QualityMetricRow
                        label="Success rate"
                        hint={`${stats.jobs.completed} completed · ${stats.jobs.failed} failed`}
                        value={stats.jobs.success_rate}
                        tone="#1F4D3A"
                      />
                    </div>
                    <div className="stats-quality-overall-facts">
                      <div className="stats-quality-fact">
                        <p className="stats-quality-fact-label">Completed</p>
                        <p className="stats-quality-fact-value tabular-nums">{stats.jobs.completed}</p>
                      </div>
                      <div className="stats-quality-fact">
                        <p className="stats-quality-fact-label">Failed</p>
                        <p className="stats-quality-fact-value tabular-nums">{stats.jobs.failed}</p>
                      </div>
                      <div className="stats-quality-fact">
                        <p className="stats-quality-fact-label">Avg processing</p>
                        <p className="stats-quality-fact-value tabular-nums">
                          {formatDurationMs(stats.avg_processing_ms)}
                        </p>
                      </div>
                    </div>
                  </>
                ) : null
              }
            />
          </div>

          <div className="stats-bento-half">
            <DistributionInsightPanel
              kicker="Library"
              title="Document sources"
              emptyHint="Upload a file to see source mix."
              breakdownTab="By source"
              breakdownDescription="See how each document entered the workspace."
              overallDescription="See one combined picture of where library files came from."
              unitLabel="library file"
              shareLabel="Share of library"
              splitTitle="How sources are split"
              legend={
                <>
                  <span>
                    <strong>Source</strong> — how the file entered the library
                  </span>
                  <span className="stats-quality-legend-sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong>Share</strong> — portion of all library files
                  </span>
                </>
              }
              items={kindData.map((row, index) => ({
                id: row.name,
                name: row.name,
                count: row.count,
                tone: CATEGORY_MIX_TONES[index % CATEGORY_MIX_TONES.length],
              }))}
              total={stats.total_documents}
              overallExtras={
                kindData.length ? (
                  <div className="stats-quality-overall-facts">
                    <div className="stats-quality-fact">
                      <p className="stats-quality-fact-label">Typical size</p>
                      <p className="stats-quality-fact-value tabular-nums">
                        {formatBytes(stats.library.avg_size_bytes)}
                      </p>
                    </div>
                    <div className="stats-quality-fact">
                      <p className="stats-quality-fact-label">Pages indexed</p>
                      <p className="stats-quality-fact-value tabular-nums">
                        {stats.library.total_pages || 0}
                      </p>
                    </div>
                  </div>
                ) : null
              }
            />
          </div>

          <div className="stats-bento-main">
            <Card kicker="AI" title="Workspace engagement" description="Briefs, Q&A, and practice adoption across documents.">
              <div className="stats-engagement-grid">
                <EngagementTile
                  icon={Sparkles}
                  label="Briefs"
                  value={stats.engagement.documents_with_brief}
                  total={stats.total_documents}
                  tone="forest"
                />
                <EngagementTile
                  icon={MessageSquare}
                  label="Q&A threads"
                  value={stats.engagement.documents_with_chat}
                  total={stats.total_documents}
                  tone="stamp"
                  hint={`${stats.engagement.chat_messages} messages`}
                />
                <EngagementTile
                  icon={BookOpen}
                  label="Practice sets"
                  value={stats.engagement.documents_with_quiz}
                  total={stats.total_documents}
                  tone="ink"
                />
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section id="stats-quality" className="stats-section">
        <div className="stats-section-head">
          <h2 className="stats-section-title">Quality</h2>
          <span className="stats-section-rule" />
        </div>

        <div className="stats-bento">
          <div className="stats-bento-half">
            <DistributionInsightPanel
              kicker="OCR"
              title="Document mix"
              emptyHint="Run OCR to populate categories."
              breakdownTab="By category"
              breakdownDescription="See how classified documents are distributed by type."
              overallDescription="See one combined picture of the classification mix."
              unitLabel="classified file"
              shareLabel="Share of classified"
              splitTitle="How categories are split"
              legend={
                <>
                  <span>
                    <strong>Category</strong> — document type from OCR
                  </span>
                  <span className="stats-quality-legend-sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong>Quality note</strong> — average confidence and completeness
                  </span>
                </>
              }
              items={stats.categories.map((row, index) => ({
                id: row.category,
                name: prettyCategory(row.category),
                count: row.count,
                tone: CATEGORY_MIX_TONES[index % CATEGORY_MIX_TONES.length],
                note: `${pct(row.avg_confidence)} confidence · ${pct(row.avg_completeness)} complete`,
              }))}
              total={stats.categories.reduce((sum, row) => sum + row.count, 0)}
            />
          </div>

          <div className="stats-bento-half">
            <DistributionInsightPanel
              kicker="Quality"
              title="OCR confidence"
              emptyHint="No OCR results yet."
              breakdownTab="By band"
              breakdownDescription="See how OCR results land in each confidence band."
              overallDescription="See one combined picture of OCR confidence across results."
              unitLabel="OCR result"
              shareLabel="Share of OCR results"
              splitTitle="How OCR results are split"
              legend={
                <>
                  <span>
                    <strong>High</strong> — 80% or higher
                  </span>
                  <span className="stats-quality-legend-sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong>Medium</strong> — 50–79%
                  </span>
                  <span className="stats-quality-legend-sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong>Low</strong> — under 50%
                  </span>
                </>
              }
              items={BUCKETS.map((bucket) => ({
                id: bucket.key,
                name: bucket.label.split(" · ")[0],
                count: stats.confidence_buckets[bucket.key] || 0,
                tone: bucket.tone,
                note: bucket.label.includes(" · ") ? bucket.label.split(" · ")[1] : undefined,
              }))}
              total={ocrTotal}
              overallExtras={
                ocrTotal ? (
                  <>
                    <div className="stats-quality-overall-metrics">
                      <QualityMetricRow
                        label="Average OCR confidence"
                        hint="Across indexed results"
                        value={stats.avg_ocr_confidence}
                        tone="#1A1714"
                      />
                      <QualityMetricRow
                        label="Average completeness"
                        hint="How much text was recovered"
                        value={stats.avg_completeness}
                        tone="#1F4D3A"
                      />
                      <QualityMetricRow
                        label="Classification confidence"
                        hint="Category assignment certainty"
                        value={stats.ocr_volume.avg_category_confidence}
                        tone="#7C5A2B"
                      />
                    </div>
                  </>
                ) : null
              }
            />
          </div>

          <div className="stats-bento-main">
            <Card kicker="Extraction" title="Text volume" description="Words and characters captured by OCR.">
              {ocrTotal === 0 ? (
                <EmptyHint>Run OCR to measure extracted text.</EmptyHint>
              ) : (
                <div className="stats-volume-grid">
                  <VolumeTile label="Total words" value={formatCompactNumber(stats.ocr_volume.total_words)} detail={String(stats.ocr_volume.total_words)} />
                  <VolumeTile label="Total characters" value={formatCompactNumber(stats.ocr_volume.total_chars)} detail={String(stats.ocr_volume.total_chars)} />
                  <VolumeTile label="Avg words / document" value={formatCompactNumber(Math.round(stats.ocr_volume.avg_words))} detail={`${stats.ocr_volume.avg_pages.toFixed(1)} pages avg`} />
                </div>
              )}
            </Card>
          </div>

          <div className="stats-bento-main">
            <CategoryQualityPanel categories={stats.categories} />
          </div>
        </div>
      </section>

      <section id="stats-library" className="stats-section">
        <div className="stats-section-head">
          <h2 className="stats-section-title">Library & extraction</h2>
          <span className="stats-section-rule" />
        </div>

        <div className="stats-bento">
          <div className="stats-bento-half">
            <DistributionInsightPanel
              kicker="Library"
              title="File types"
              emptyHint="Upload a file to see the type mix."
              breakdownTab="By type"
              breakdownDescription="See how many library files use each extension."
              overallDescription="See one combined picture of the library file mix."
              unitLabel="library file"
              shareLabel="Share of library"
              splitTitle="How the library is split"
              legend={
                <>
                  <span>
                    <strong>File type</strong> — extension stored in the library
                  </span>
                  <span className="stats-quality-legend-sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong>Share</strong> — portion of all library files
                  </span>
                </>
              }
              items={typeData.map((row, index) => ({
                id: row.name,
                name: row.name,
                count: row.count,
                tone: CATEGORY_MIX_TONES[index % CATEGORY_MIX_TONES.length],
              }))}
              total={stats.total_documents}
            />
          </div>

          <div className="stats-bento-half">
            <DistributionInsightPanel
              kicker="OCR"
              title="Languages"
              emptyHint="No OCR language data yet."
              breakdownTab="By language"
              breakdownDescription="See which languages OCR detected across results."
              overallDescription="See one combined picture of detected languages."
              unitLabel="OCR result"
              shareLabel="Share of OCR results"
              splitTitle="How languages are split"
              legend={
                <>
                  <span>
                    <strong>Language</strong> — detected during OCR
                  </span>
                  <span className="stats-quality-legend-sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong>Share</strong> — portion of OCR results with a language
                  </span>
                </>
              }
              items={langData.map((row, index) => ({
                id: row.name,
                name: row.name,
                count: row.count,
                tone: CATEGORY_MIX_TONES[(index + 2) % CATEGORY_MIX_TONES.length],
              }))}
              total={langData.reduce((sum, row) => sum + row.count, 0) || ocrTotal}
            />
          </div>

          <div className="stats-bento-half">
            <Card kicker="Extraction" title="Detected entities" description="Typed spans across OCR results.">
              {entityData.length === 0 ? (
                <EmptyHint>Entities appear after OCR with structured extraction.</EmptyHint>
              ) : (
                <div className="stats-stack">
                  {entityData.map((row) => (
                    <StatsMeter
                      key={row.type}
                      label={prettyCategory(row.type)}
                      value={row.count}
                      max={entityMax}
                      hint={ocrTotal ? `${Math.round((row.count / ocrTotal) * 100)}% of OCR jobs` : undefined}
                      tone="#7C5A2B"
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="stats-bento-main">
            <Card kicker="Extraction" title="Most extracted fields" description="How often labeled fields appear across OCR results.">
              {stats.top_fields.length === 0 ? (
                <EmptyHint>Run OCR to populate field coverage.</EmptyHint>
              ) : (
                <div className="stats-field-grid">
                  {stats.top_fields.map((row) => (
                    <div key={row.field} className="stats-field-tile">
                      <StatsMeter
                        label={prettyCategory(row.field)}
                        value={row.count}
                        max={fieldMax}
                        hint={ocrTotal ? `${Math.round((row.count / ocrTotal) * 100)}% coverage` : undefined}
                        tone="#1A1714"
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}

export function StatsDashboardSkeleton() {
  return (
    <div className="stats-desk">
      <div className="stats-hero">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className={`stats-hero-card skeleton h-28 ${index === 0 ? "stats-hero-card-featured" : ""}`} />
        ))}
      </div>
      <div className="stats-bento">
        <div className="stats-bento-main skeleton h-72 rounded-2xl" />
        <div className="stats-bento-side skeleton h-56 rounded-2xl" />
      </div>
    </div>
  );
}

function HeroCard({
  featured,
  label,
  value,
  hint,
  icon: Icon,
  iconClass,
}: {
  featured?: boolean;
  label: string;
  value: string | number;
  hint: string;
  icon: LucideIcon;
  iconClass: string;
}) {
  return (
    <article className={`stats-hero-card ${featured ? "stats-hero-card-featured" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="stats-hero-label">{label}</p>
        <span className={`stats-hero-icon ring-1 ${iconClass}`}>
          <Icon size={16} strokeWidth={1.75} />
        </span>
      </div>
      <p className="stats-hero-value">{value}</p>
      <p className="stats-hero-hint">{hint}</p>
    </article>
  );
}

function KpiTile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="stats-kpi-tile">
      <p className="stats-kpi-label">{label}</p>
      <p className="stats-kpi-value">{value}</p>
      <p className="stats-kpi-hint">{hint}</p>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | number }) {
  return (
    <div className="stats-mini-stat">
      <span className="stats-mini-stat-icon">
        <Icon size={14} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="stats-mini-stat-label">{label}</p>
        <p className="stats-mini-stat-value">{value}</p>
      </div>
    </div>
  );
}

function EngagementTile({
  icon: Icon,
  label,
  value,
  total,
  tone,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  total: number;
  tone: "forest" | "stamp" | "ink";
  hint?: string;
}) {
  const share = total ? Math.round((value / total) * 100) : 0;
  const toneClass =
    tone === "forest" ? "text-forest bg-forest/10 ring-forest/15" : tone === "stamp" ? "text-stamp bg-stamp/10 ring-stamp/15" : "text-ink bg-ink/5 ring-ink/10";
  const fillClass =
    tone === "forest" ? "bg-forest" : tone === "stamp" ? "bg-stamp" : "bg-ink";
  return (
    <div className="stats-engagement-tile">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="stats-engagement-label">{label}</p>
          <p className="stats-engagement-value">{value}</p>
        </div>
        <span className={`stats-hero-icon ring-1 ${toneClass}`}>
          <Icon size={15} strokeWidth={1.75} />
        </span>
      </div>
      <p className="stats-engagement-hint">
        {total ? `${share}% of library` : "No documents yet"}
        {hint ? ` · ${hint}` : ""}
      </p>
      <div className="stats-meter-track mt-3">
        <div className={`stats-meter-fill ${fillClass}`} style={{ width: `${Math.max(share, value ? 4 : 0)}%` }} />
      </div>
    </div>
  );
}

function RingGauge({
  value,
  label,
  tone,
  display,
}: {
  value: number;
  label: string;
  tone: string;
  display: string;
}) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const dash = c * Math.min(1, Math.max(0, value));
  return (
    <div className="stats-ring-wrap">
      <div className="stats-ring">
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r={r} fill="none" stroke="#E5D9C6" strokeWidth="6" />
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke={tone}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
          />
        </svg>
        <span className="stats-ring-value">{display}</span>
      </div>
      <span className="stats-ring-label">{label}</span>
    </div>
  );
}

type MixView = "breakdown" | "aggregated";
type MixSort = "count" | "name";

type DistributionItem = {
  id: string;
  name: string;
  count: number;
  tone: string;
  note?: string;
};

function DistributionInsightPanel({
  kicker,
  title,
  emptyHint,
  items,
  total,
  unitLabel,
  shareLabel,
  splitTitle,
  breakdownTab,
  overallTab = "Overall",
  breakdownDescription,
  overallDescription,
  legend,
  overallExtras,
}: {
  kicker: string;
  title: string;
  emptyHint: string;
  items: DistributionItem[];
  total: number;
  unitLabel: string;
  shareLabel: string;
  splitTitle: string;
  breakdownTab: string;
  overallTab?: string;
  breakdownDescription: string;
  overallDescription: string;
  legend: ReactNode;
  overallExtras?: ReactNode;
}) {
  const [view, setView] = useState<MixView>("aggregated");
  const [sort, setSort] = useState<MixSort>("count");

  const activeItems = useMemo(() => items.filter((row) => row.count > 0), [items]);
  const denom = total || activeItems.reduce((sum, row) => sum + row.count, 0);

  const ranked = useMemo(() => {
    const rows = activeItems.map((row) => ({
      ...row,
      share: denom ? row.count / denom : 0,
    }));
    return rows.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      return b.count - a.count || a.name.localeCompare(b.name);
    });
  }, [activeItems, denom, sort]);

  const leader = ranked[0];

  return (
    <Card
      kicker={kicker}
      title={title}
      description={view === "breakdown" ? breakdownDescription : overallDescription}
    >
      {denom === 0 || ranked.length === 0 ? (
        <EmptyHint>{emptyHint}</EmptyHint>
      ) : (
        <div className="stats-quality-panel">
          <div className="stats-quality-toolbar">
            <div className="stats-view-toggle" role="tablist" aria-label={`${title} view`}>
              <button
                type="button"
                role="tab"
                aria-selected={view === "breakdown"}
                className={`stats-view-btn ${view === "breakdown" ? "stats-view-btn-on" : ""}`}
                onClick={() => setView("breakdown")}
              >
                {breakdownTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "aggregated"}
                className={`stats-view-btn ${view === "aggregated" ? "stats-view-btn-on" : ""}`}
                onClick={() => setView("aggregated")}
              >
                {overallTab}
              </button>
            </div>

            {view === "breakdown" ? (
              <div className="stats-quality-sort">
                <span className="stats-quality-sort-label">Sort</span>
                <div className="stats-sort-toggle" role="group" aria-label={`Sort ${title}`}>
                  {(
                    [
                      ["count", "Most common"],
                      ["name", "A–Z"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={sort === id}
                      className={`stats-sort-btn ${sort === id ? "stats-sort-btn-on" : ""}`}
                      onClick={() => setSort(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <p className="stats-quality-legend">{legend}</p>

          {view === "aggregated" ? (
            <div className="stats-quality-aggregate animate-rise" role="tabpanel">
              <p className="stats-quality-summary">
                Across <strong className="tabular-nums text-ink">{denom}</strong> {unitLabel}
                {denom === 1 ? "" : "s"} in{" "}
                <strong className="tabular-nums text-ink">{ranked.length}</strong> group
                {ranked.length === 1 ? "" : "s"}
                {leader
                  ? `, mostly ${leader.name} (${Math.round(leader.share * 100)}%)`
                  : ""}
                .
              </p>

              {overallExtras}

              <div className="stats-quality-mix">
                <div className="stats-quality-mix-head">
                  <p className="stats-quality-mix-title">{splitTitle}</p>
                  <p className="stats-quality-mix-caption">
                    {denom} {unitLabel}
                    {denom === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="stats-quality-mix-bar" aria-hidden="true">
                  {ranked.map((row) =>
                    row.share ? (
                      <div
                        key={row.id}
                        className="stats-quality-mix-segment"
                        style={{ width: `${row.share * 100}%`, backgroundColor: row.tone }}
                        title={`${row.name}: ${row.count} of ${denom}`}
                      />
                    ) : null,
                  )}
                </div>
                <ul className="stats-quality-rank">
                  {ranked.map((row, rank) => (
                    <li key={row.id} className="stats-quality-rank-row">
                      <span className="stats-quality-rank-index tabular-nums">{rank + 1}</span>
                      <span className="stats-quality-rank-swatch" style={{ backgroundColor: row.tone }} />
                      <div className="stats-quality-rank-main">
                        <div className="stats-quality-rank-top">
                          <span className="stats-quality-rank-name">{row.name}</span>
                          <span className="stats-quality-rank-meta tabular-nums">
                            {row.count} of {denom} ({Math.round(row.share * 100)}%)
                          </span>
                        </div>
                        <div className="stats-quality-rank-track">
                          <div
                            className="stats-quality-rank-fill"
                            style={{
                              width: `${Math.max(row.share * 100, row.count ? 3 : 0)}%`,
                              backgroundColor: row.tone,
                            }}
                          />
                        </div>
                        {row.note ? <div className="stats-quality-rank-scores">{row.note}</div> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="stats-category-grid animate-rise" role="tabpanel">
              {ranked.map((row) => (
                <DistributionItemCard
                  key={row.id}
                  name={row.name}
                  count={row.count}
                  total={denom}
                  unitLabel={unitLabel}
                  shareLabel={shareLabel}
                  share={row.share}
                  tone={row.tone}
                  note={row.note}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function DistributionItemCard({
  name,
  count,
  total,
  unitLabel,
  shareLabel,
  share,
  tone,
  note,
}: {
  name: string;
  count: number;
  total: number;
  unitLabel: string;
  shareLabel: string;
  share: number;
  tone: string;
  note?: string;
}) {
  const sharePct = Math.round(share * 100);
  return (
    <article className="stats-category-card" style={{ "--category-tone": tone } as CSSProperties}>
      <div className="stats-category-card-accent" aria-hidden="true" />
      <div className="stats-category-card-head">
        <div className="min-w-0">
          <h3 className="stats-category-card-title">{name}</h3>
          <p className="stats-category-card-share">
            <span className="tabular-nums font-semibold text-ink">{count}</span> of{" "}
            <span className="tabular-nums">{total}</span> {unitLabel}
            {total === 1 ? "" : "s"}
          </p>
          {note ? <p className="stats-distribution-note">{note}</p> : null}
        </div>
      </div>

      <div className="stats-category-share-block">
        <div className="stats-category-share-head">
          <span>{shareLabel}</span>
          <span className="tabular-nums font-semibold text-ink">{sharePct}%</span>
        </div>
        <div className="stats-category-share-track" aria-hidden="true">
          <div className="stats-category-share-fill" style={{ width: `${Math.max(sharePct, count ? 4 : 0)}%` }} />
        </div>
      </div>
    </article>
  );
}

const CATEGORY_MIX_TONES = ["#1A1714", "#9B2C2C", "#1F4D3A", "#7C5A2B", "#2C3338"] as const;

type QualityView = "breakdown" | "aggregated";
type QualitySort = "files" | "quality" | "name";

function categoryQualityScore(confidence: number, completeness: number) {
  return (confidence + completeness) / 2;
}

function CategoryQualityPanel({
  categories,
}: {
  categories: StatsOverview["categories"];
}) {
  const [view, setView] = useState<QualityView>("aggregated");
  const [sort, setSort] = useState<QualitySort>("files");

  const totals = useMemo(() => {
    const files = categories.reduce((sum, row) => sum + row.count, 0);
    const weight = (row: (typeof categories)[number]) => row.count || 0;
    const conf =
      files > 0
        ? categories.reduce((sum, row) => sum + row.avg_confidence * weight(row), 0) / files
        : 0;
    const complete =
      files > 0
        ? categories.reduce((sum, row) => sum + row.avg_completeness * weight(row), 0) / files
        : 0;
    const words =
      files > 0
        ? categories.reduce((sum, row) => sum + row.avg_word_count * weight(row), 0) / files
        : 0;
    const leader = [...categories].sort((a, b) => b.count - a.count)[0];
    return { files, conf, complete, words, leader };
  }, [categories]);

  const ranked = useMemo(() => {
    const rows = categories.map((row, index) => ({
      ...row,
      name: prettyCategory(row.category),
      share: totals.files ? row.count / totals.files : 0,
      score: categoryQualityScore(row.avg_confidence, row.avg_completeness),
      tone: CATEGORY_MIX_TONES[index % CATEGORY_MIX_TONES.length],
    }));
    return rows.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "quality") return b.score - a.score || b.count - a.count;
      return b.count - a.count || a.name.localeCompare(b.name);
    });
  }, [categories, sort, totals.files]);

  return (
    <Card
      kicker="Quality"
      title="Category quality"
      description={
        view === "breakdown"
          ? "See how each document type is performing on its own."
          : "See one combined picture across every classified file."
      }
    >
      {categories.length === 0 ? (
        <EmptyHint>No classified documents yet.</EmptyHint>
      ) : (
        <div className="stats-quality-panel">
          <div className="stats-quality-toolbar">
            <div className="stats-view-toggle" role="tablist" aria-label="Category quality view">
              <button
                type="button"
                role="tab"
                aria-selected={view === "breakdown"}
                className={`stats-view-btn ${view === "breakdown" ? "stats-view-btn-on" : ""}`}
                onClick={() => setView("breakdown")}
              >
                By category
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "aggregated"}
                className={`stats-view-btn ${view === "aggregated" ? "stats-view-btn-on" : ""}`}
                onClick={() => setView("aggregated")}
              >
                Overall
              </button>
            </div>

            {view === "breakdown" ? (
              <div className="stats-quality-sort">
                <span className="stats-quality-sort-label">Sort</span>
                <div className="stats-sort-toggle" role="group" aria-label="Sort categories">
                  {(
                    [
                      ["files", "Most files"],
                      ["quality", "Best quality"],
                      ["name", "A–Z"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={sort === id}
                      className={`stats-sort-btn ${sort === id ? "stats-sort-btn-on" : ""}`}
                      onClick={() => setSort(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <p className="stats-quality-legend">
            <span>
              <strong>Confidence</strong> — how sure OCR is
            </span>
            <span className="stats-quality-legend-sep" aria-hidden="true">
              ·
            </span>
            <span>
              <strong>Completeness</strong> — how much text was recovered
            </span>
          </p>

          {view === "aggregated" ? (
            <div className="stats-quality-aggregate animate-rise" role="tabpanel">
              <p className="stats-quality-summary">
                Across <strong className="tabular-nums text-ink">{totals.files}</strong> classified file
                {totals.files === 1 ? "" : "s"} in{" "}
                <strong className="tabular-nums text-ink">{categories.length}</strong> categor
                {categories.length === 1 ? "y" : "ies"}
                {totals.leader
                  ? `, mostly ${prettyCategory(totals.leader.category)} (${Math.round(
                      (totals.leader.count / totals.files) * 100,
                    )}%)`
                  : ""}
                .
              </p>

              <div className="stats-quality-overall-metrics">
                <QualityMetricRow
                  label="OCR confidence"
                  hint="Weighted by file count"
                  value={totals.conf}
                  tone="#1A1714"
                />
                <QualityMetricRow
                  label="Text completeness"
                  hint="Weighted by file count"
                  value={totals.complete}
                  tone="#1F4D3A"
                />
              </div>

              <div className="stats-quality-overall-facts">
                <div className="stats-quality-fact">
                  <p className="stats-quality-fact-label">Average words</p>
                  <p className="stats-quality-fact-value tabular-nums">
                    {Math.round(totals.words).toLocaleString()}
                  </p>
                </div>
                <div className="stats-quality-fact">
                  <p className="stats-quality-fact-label">Largest category</p>
                  <p className="stats-quality-fact-value">
                    {totals.leader ? prettyCategory(totals.leader.category) : "—"}
                  </p>
                </div>
              </div>

              <div className="stats-quality-mix">
                <div className="stats-quality-mix-head">
                  <p className="stats-quality-mix-title">How files are split</p>
                  <p className="stats-quality-mix-caption">{totals.files} classified files</p>
                </div>
                <div className="stats-quality-mix-bar" aria-hidden="true">
                  {ranked.map((row) =>
                    row.share ? (
                      <div
                        key={row.category}
                        className="stats-quality-mix-segment"
                        style={{ width: `${row.share * 100}%`, backgroundColor: row.tone }}
                        title={`${row.name}: ${row.count} of ${totals.files}`}
                      />
                    ) : null,
                  )}
                </div>
                <ul className="stats-quality-rank">
                  {ranked.map((row, rank) => (
                    <li key={row.category} className="stats-quality-rank-row">
                      <span className="stats-quality-rank-index tabular-nums">{rank + 1}</span>
                      <span className="stats-quality-rank-swatch" style={{ backgroundColor: row.tone }} />
                      <div className="stats-quality-rank-main">
                        <div className="stats-quality-rank-top">
                          <span className="stats-quality-rank-name">{row.name}</span>
                          <span className="stats-quality-rank-meta tabular-nums">
                            {row.count} of {totals.files} ({Math.round(row.share * 100)}%)
                          </span>
                        </div>
                        <div className="stats-quality-rank-track">
                          <div
                            className="stats-quality-rank-fill"
                            style={{
                              width: `${Math.max(row.share * 100, row.count ? 3 : 0)}%`,
                              backgroundColor: row.tone,
                            }}
                          />
                        </div>
                        <div className="stats-quality-rank-scores">
                          <span>Confidence {pct(row.avg_confidence)}</span>
                          <span>Completeness {pct(row.avg_completeness)}</span>
                          <span>Avg words {Math.round(row.avg_word_count).toLocaleString()}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="stats-category-grid animate-rise" role="tabpanel">
              {ranked.map((row) => (
                <CategoryQualityCard
                  key={row.category}
                  name={row.name}
                  count={row.count}
                  totalFiles={totals.files}
                  confidence={row.avg_confidence}
                  completeness={row.avg_completeness}
                  words={Math.round(row.avg_word_count)}
                  share={row.share}
                  tone={row.tone}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function CategoryQualityCard({
  name,
  count,
  totalFiles,
  confidence,
  completeness,
  words,
  share,
  tone,
}: {
  name: string;
  count: number;
  totalFiles: number;
  confidence: number;
  completeness: number;
  words: number;
  share: number;
  tone: string;
}) {
  const sharePct = Math.round(share * 100);
  return (
    <article className="stats-category-card" style={{ "--category-tone": tone } as CSSProperties}>
      <div className="stats-category-card-accent" aria-hidden="true" />
      <div className="stats-category-card-head">
        <div className="min-w-0">
          <h3 className="stats-category-card-title">{name}</h3>
          <p className="stats-category-card-share">
            <span className="tabular-nums font-semibold text-ink">{count}</span> of{" "}
            <span className="tabular-nums">{totalFiles}</span> classified file
            {totalFiles === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      <div className="stats-category-share-block">
        <div className="stats-category-share-head">
          <span>Share of classified</span>
          <span className="tabular-nums font-semibold text-ink">{sharePct}%</span>
        </div>
        <div className="stats-category-share-track" aria-hidden="true">
          <div className="stats-category-share-fill" style={{ width: `${Math.max(sharePct, count ? 4 : 0)}%` }} />
        </div>
      </div>

      <div className="stats-category-metrics">
        <QualityMetricRow label="Confidence" value={confidence} tone="#1A1714" compact />
        <QualityMetricRow label="Completeness" value={completeness} tone="#1F4D3A" compact />
      </div>

      <div className="stats-category-foot">
        <span>Average words</span>
        <strong className="tabular-nums text-ink">{words.toLocaleString()}</strong>
      </div>
    </article>
  );
}

function QualityMetricRow({
  label,
  value,
  tone,
  hint,
  compact = false,
}: {
  label: string;
  value: number;
  tone: string;
  hint?: string;
  compact?: boolean;
}) {
  const width = Math.round(value * 100);
  return (
    <div className={`stats-quality-metric ${compact ? "stats-quality-metric-compact" : ""}`}>
      <div className="stats-quality-metric-head">
        <div className="min-w-0">
          <span className="stats-quality-metric-label">{label}</span>
          {hint ? <span className="stats-quality-metric-hint">{hint}</span> : null}
        </div>
        <span className="stats-quality-metric-value tabular-nums">{pct(value)}</span>
      </div>
      <div className="stats-meter-track stats-meter-track-readable">
        <div className="stats-meter-fill" style={{ width: `${width}%`, backgroundColor: tone }} />
      </div>
    </div>
  );
}

function VolumeTile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="stats-volume-tile">
      <p className="stats-volume-label">{label}</p>
      <p className="stats-volume-value">{value}</p>
      <p className="stats-volume-detail">{detail}</p>
    </div>
  );
}

function StatsMeter({
  label,
  value,
  max,
  total,
  hint,
  tone,
  unit,
}: {
  label: string;
  value: number;
  max: number;
  total?: number;
  hint?: string;
  tone: string;
  unit?: string;
}) {
  const share = max ? Math.min(1, value / max) : 0;
  const whole = total ? Math.round((value / total) * 100) : null;
  return (
    <div className="stats-meter">
      <div className="stats-meter-head">
        <span className="stats-meter-label">{label}</span>
        <span className="stats-meter-meta">
          {value}
          {unit || ""}
          {hint ? ` · ${hint}` : whole != null ? ` · ${whole}%` : ""}
        </span>
      </div>
      <div className="stats-meter-track">
        <div className="stats-meter-fill" style={{ width: `${Math.max(share * 100, value ? 3 : 0)}%`, backgroundColor: tone }} />
      </div>
    </div>
  );
}

function EmptyHint({ children }: { children: React.ReactNode }) {
  return <p className="stats-empty-hint">{children}</p>;
}

function DeskTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink/10 bg-white px-3 py-2.5 text-xs shadow-lift">
      <p className="font-semibold text-ink">{label}</p>
      <ul className="mt-2 space-y-1.5">
        {payload.map((item) => (
          <li key={item.name} className="flex items-center justify-between gap-6 text-ink/70">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name}
            </span>
            <span className="tabular-nums font-medium text-ink">{item.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
