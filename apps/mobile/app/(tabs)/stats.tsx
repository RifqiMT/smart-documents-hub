import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api, type StatsOverview, type StatsScope } from "../../lib/api";
import { colors, fonts, radius } from "../../lib/theme";
import { prettyCategory, formatBytes, formatDurationMs, languageName, prettyDocumentKind, formatCompactNumber } from "../../lib/format";
import { Card, CardBody, CardHeader, PageHero, Screen, Section, SkeletonHero, SkeletonStatRow } from "../../lib/ui";

const SERIES = [
  { key: "uploads" as const, label: "Uploads", color: colors.ink },
  { key: "conversions" as const, label: "Convert", color: colors.stamp },
  { key: "merges" as const, label: "Merge", color: colors.forest },
  { key: "ocr_jobs" as const, label: "OCR", color: "#7C5A2B" },
];

const SCOPE_OPTIONS: { id: StatsScope; label: string }[] = [
  { id: "existing", label: "Existing" },
  { id: "deleted", label: "Deleted" },
  { id: "all", label: "All" },
];

export default function StatsScreen() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [scope, setScope] = useState<StatsScope>("existing");
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    (soft = false, nextScope: StatsScope = scope) => {
      if (soft) setRefreshing(true);
      setError("");
      return api
        .stats(nextScope)
        .then(setStats)
        .catch((err) => setError(err instanceof Error ? err.message : "Could not load statistics"))
        .finally(() => setRefreshing(false));
    },
    [scope]
  );

  useEffect(() => {
    void load(false, scope);
  }, [load, scope]);

  if (error && !stats) {
    return (
      <Screen>
        <Text style={{ color: colors.stamp }}>{error}</Text>
      </Screen>
    );
  }
  if (!stats) {
    return (
      <Screen>
        <SkeletonHero />
        <Section>
          <SkeletonStatRow />
          <View style={{ marginTop: 10 }}>
            <SkeletonStatRow />
          </View>
          <View style={{ marginTop: 10 }}>
            <SkeletonStatRow />
          </View>
        </Section>
      </Screen>
    );
  }

  const ocrTotal =
    (stats.confidence_buckets.high || 0) +
    (stats.confidence_buckets.medium || 0) +
    (stats.confidence_buckets.low || 0);
  const timeline = stats.timeline || [];
  const period = timeline.reduce(
    (acc, day) => ({
      uploads: acc.uploads + day.uploads,
      conversions: acc.conversions + day.conversions,
      merges: acc.merges + day.merges,
      ocr_jobs: acc.ocr_jobs + day.ocr_jobs,
    }),
    { uploads: 0, conversions: 0, merges: 0, ocr_jobs: 0 }
  );
  const types = Object.entries(stats.file_types || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const languages = Object.entries(stats.languages || {}).sort((a, b) => b[1] - a[1]);
  const fields = (stats.top_fields || []).slice(0, 8);
  const kinds = Object.entries(stats.library?.kinds || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const entities = (stats.top_entity_types || []).slice(0, 6);
  const periodTotal = period.uploads + period.conversions + period.merges + period.ocr_jobs;
  const counts = stats.scope_counts;

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(true, scope)}>
      <PageHero
        kicker="Operations"
        title="Statistics"
        description="Switch between existing, deleted, and all workspace data."
        highlights={["Existing", "Deleted", "All data", "Sections"]}
      />

      <Section>
        <View style={styles.scopeToggle}>
          {SCOPE_OPTIONS.map((option) => {
            const active = scope === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => setScope(option.id)}
                style={[styles.scopeChip, active && styles.scopeChipOn]}
              >
                <Text style={[styles.scopeChipLabel, active && styles.scopeChipLabelOn]}>{option.label}</Text>
                <Text style={[styles.scopeChipCount, active && styles.scopeChipCountOn]}>
                  {counts?.[option.id] ?? 0}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <HeroBand
          documents={stats.total_documents}
          pdfs={stats.total_pdfs}
          storage={formatBytes(stats.total_storage_bytes || 0)}
          success={stats.jobs.total ? `${Math.round(stats.jobs.success_rate * 100)}%` : "—"}
          coverage={stats.library.with_ocr ? `${Math.round(stats.library.ocr_coverage * 100)}%` : "—"}
          words={stats.ocr_volume.total_words ? formatCompactNumber(stats.ocr_volume.total_words) : "—"}
        />

        <HealthRow
          success={stats.jobs.success_rate}
          coverage={stats.library.ocr_coverage}
          completeness={ocrTotal ? stats.avg_completeness : 0}
          hasJobs={stats.jobs.total > 0}
          hasOcr={stats.library.with_ocr > 0}
          hasCompleteness={ocrTotal > 0}
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          {SERIES.map((item) => (
            <View key={item.key} style={styles.chip}>
              <View style={[styles.chipDot, { backgroundColor: item.color }]} />
              <Text style={styles.chipText}>{item.label}</Text>
              <Text style={styles.chipValue}>{period[item.key]}</Text>
            </View>
          ))}
        </View>
      </Section>

      <SectionLabel title="Activity" />
      <Section>
      <Card>
        <CardHeader
          kicker="Pulse"
          title="Last 14 days"
          description={`${periodTotal} events · ${period.uploads} uploads · ${period.ocr_jobs} OCR`}
        />
        <CardBody>
        <Spark timeline={timeline} />
        </CardBody>
      </Card>
      </Section>

      <SectionLabel title="Pipeline" />
      <Section>
      <Card>
        <CardHeader kicker="Pipeline" title="Job performance" description="Volume and timing by job type." />
        <CardBody>
          {stats.jobs.total === 0 ? (
            <Text style={{ color: colors.muted }}>Run convert, merge, or OCR to populate job metrics.</Text>
          ) : (
            <View style={{ gap: 12 }}>
              <Meter label="Convert" value={stats.jobs.convert} total={stats.jobs.total} color={colors.stamp} hint={formatDurationMs(stats.jobs.avg_convert_ms)} />
              <Meter label="Merge" value={stats.jobs.merge} total={stats.jobs.total} color={colors.forest} hint={formatDurationMs(stats.jobs.avg_merge_ms)} />
              <Meter label="OCR" value={stats.jobs.ocr} total={stats.jobs.total} color="#7C5A2B" hint={formatDurationMs(stats.jobs.avg_ocr_ms)} />
              <Meter label="Completed" value={stats.jobs.completed} total={stats.jobs.total} color={colors.forest} />
              {stats.jobs.failed ? <Meter label="Failed" value={stats.jobs.failed} total={stats.jobs.total} color={colors.stamp} /> : null}
            </View>
          )}
        </CardBody>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <CardHeader kicker="Library" title="Document sources" description="How files entered the workspace." />
        <CardBody>
          {kinds.length === 0 ? (
            <Text style={{ color: colors.muted }}>Upload a file to see source mix.</Text>
          ) : (
            <View style={{ gap: 12 }}>
              {kinds.map(([name, count]) => (
                <Meter
                  key={name}
                  label={prettyDocumentKind(name)}
                  value={count}
                  total={stats.total_documents || count}
                  color={colors.ink}
                />
              ))}
            </View>
          )}
        </CardBody>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <CardHeader kicker="AI" title="Engagement" description="Briefs, Q&A, and practice adoption." />
        <CardBody>
          <View style={{ gap: 12 }}>
            <Meter label="Briefs" value={stats.engagement.documents_with_brief} total={stats.total_documents || 1} color={colors.ink} />
            <Meter
              label="Q&A threads"
              value={stats.engagement.documents_with_chat}
              total={stats.total_documents || 1}
              color={colors.stamp}
              hint={`${stats.engagement.chat_messages} messages`}
            />
            <Meter label="Practice sets" value={stats.engagement.documents_with_quiz} total={stats.total_documents || 1} color={colors.forest} />
          </View>
        </CardBody>
      </Card>

      <SectionLabel title="Quality" />
      <Card style={{ marginTop: 0 }}>
        <CardHeader kicker="Quality" title="OCR confidence" description="Engine score mix and extraction completeness." />
        <CardBody>
        {ocrTotal === 0 ? (
          <Text style={{ color: colors.muted }}>Run OCR to measure confidence.</Text>
        ) : (
          <View style={{ gap: 12 }}>
            <StackBar
              parts={[
                { value: stats.confidence_buckets.high || 0, color: colors.forest },
                { value: stats.confidence_buckets.medium || 0, color: "#7C5A2B" },
                { value: stats.confidence_buckets.low || 0, color: colors.stamp },
              ]}
              total={ocrTotal}
            />
            <Meter label="High · 80%+" value={stats.confidence_buckets.high || 0} total={ocrTotal} color={colors.forest} />
            <Meter label="Medium · 50–79%" value={stats.confidence_buckets.medium || 0} total={ocrTotal} color="#7C5A2B" />
            <Meter label="Low · under 50%" value={stats.confidence_buckets.low || 0} total={ocrTotal} color={colors.stamp} />
            <Meter label="Completeness" value={Math.round(stats.avg_completeness * 100)} total={100} color={colors.forest} unit="%" />
          </View>
        )}
        </CardBody>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <CardHeader kicker="OCR" title="Categories" description="How files were classified." />
        <CardBody>
        {stats.categories.length === 0 ? (
          <Text style={{ marginTop: 8, color: colors.muted }}>Run OCR to populate categories.</Text>
        ) : (
          <View style={{ marginTop: 12, gap: 12 }}>
            {stats.categories.map((row) => (
              <Meter
                key={row.category}
                label={prettyCategory(row.category)}
                value={row.count}
                total={Math.max(...stats.categories.map((item) => item.count), 1)}
                color={colors.ink}
                hint={`${Math.round(row.avg_confidence * 100)}% conf`}
              />
            ))}
          </View>
        )}
        </CardBody>
      </Card>

      <SectionLabel title="Library" />
      {types.length ? (
        <Card style={{ marginTop: 12 }}>
          <CardHeader kicker="Library" title="File types" />
          <CardBody>
          <View style={{ gap: 12 }}>
            {types.map(([name, count]) => (
              <Meter
                key={name}
                label={name.replace(/^\./, "").toUpperCase() || "Unknown"}
                value={count}
                total={stats.total_documents || count}
                color={colors.stamp}
              />
            ))}
          </View>
          </CardBody>
        </Card>
      ) : null}

      {languages.length ? (
        <Card style={{ marginTop: 12 }}>
          <CardHeader kicker="OCR" title="Languages" />
          <CardBody>
          <View style={{ gap: 12 }}>
            {languages.map(([name, count]) => (
              <Meter key={name} label={languageName(name)} value={count} total={ocrTotal || count} color="#7C5A2B" />
            ))}
          </View>
          </CardBody>
        </Card>
      ) : null}

      {fields.length ? (
        <Card style={{ marginTop: 12 }}>
          <CardHeader kicker="Extraction" title="Extracted fields" />
          <CardBody>
          <View style={{ gap: 12 }}>
            {fields.map((row) => (
              <Meter
                key={row.field}
                label={row.field.replace(/_/g, " ")}
                value={row.count}
                total={Math.max(...fields.map((item) => item.count), 1)}
                color={colors.ink}
              />
            ))}
          </View>
          </CardBody>
        </Card>
      ) : null}

      {entities.length ? (
        <Card style={{ marginTop: 12 }}>
          <CardHeader kicker="Extraction" title="Detected entities" />
          <CardBody>
            <View style={{ gap: 12 }}>
              {entities.map((row) => (
                <Meter
                  key={row.type}
                  label={prettyCategory(row.type)}
                  value={row.count}
                  total={Math.max(...entities.map((item) => item.count), 1)}
                  color="#7C5A2B"
                />
              ))}
            </View>
          </CardBody>
        </Card>
      ) : null}
      </Section>
    </Screen>
  );
}

function SectionLabel({ title }: { title: string }) {
  return (
    <View style={styles.sectionLabelRow}>
      <Text style={styles.sectionLabel}>{title}</Text>
      <View style={styles.sectionRule} />
    </View>
  );
}

function HeroBand({
  documents,
  pdfs,
  storage,
  success,
  coverage,
  words,
}: {
  documents: number;
  pdfs: number;
  storage: string;
  success: string;
  coverage: string;
  words: string;
}) {
  return (
    <View style={styles.heroBand}>
      <View style={styles.heroFeatured}>
        <Text style={styles.heroFeaturedLabel}>Library</Text>
        <Text style={styles.heroFeaturedValue}>{documents}</Text>
        <Text style={styles.heroFeaturedHint}>{pdfs} PDF · {storage}</Text>
      </View>
      <View style={styles.heroGrid}>
        <View style={styles.heroTile}>
          <Text style={styles.heroTileLabel}>Success</Text>
          <Text style={styles.heroTileValue}>{success}</Text>
        </View>
        <View style={styles.heroTile}>
          <Text style={styles.heroTileLabel}>Indexed</Text>
          <Text style={styles.heroTileValue}>{coverage}</Text>
        </View>
        <View style={[styles.heroTile, { flex: 1, minWidth: "100%" }]}>
          <Text style={styles.heroTileLabel}>Words captured</Text>
          <Text style={styles.heroTileValue}>{words}</Text>
        </View>
      </View>
    </View>
  );
}

function HealthRow({
  success,
  coverage,
  completeness,
  hasJobs,
  hasOcr,
  hasCompleteness,
}: {
  success: number;
  coverage: number;
  completeness: number;
  hasJobs: boolean;
  hasOcr: boolean;
  hasCompleteness: boolean;
}) {
  return (
    <View style={styles.healthRow}>
      <HealthRing label="Jobs" value={hasJobs ? success : 0} display={hasJobs ? `${Math.round(success * 100)}%` : "—"} color={colors.forest} />
      <HealthRing label="Indexed" value={hasOcr ? coverage : 0} display={hasOcr ? `${Math.round(coverage * 100)}%` : "—"} color={colors.stamp} />
      <HealthRing label="Complete" value={hasCompleteness ? completeness : 0} display={hasCompleteness ? `${Math.round(completeness * 100)}%` : "—"} color="#7C5A2B" />
    </View>
  );
}

function HealthRing({ label, value, display, color }: { label: string; value: number; display: string; color: string }) {
  const pctWidth = Math.max(Math.round(Math.min(1, value) * 100), value ? 8 : 0);
  return (
    <View style={styles.healthRing}>
      <Text style={styles.healthRingValue}>{display}</Text>
      <View style={styles.healthRingTrack}>
        <View style={[styles.healthRingFill, { width: `${pctWidth}%` as `${number}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.healthRingLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scopeToggle: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 12,
    padding: 4,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: "#fff",
  },
  scopeChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: radius.md,
  },
  scopeChipOn: {
    backgroundColor: colors.ink,
  },
  scopeChipLabel: {
    fontSize: 11,
    fontFamily: fonts.semibold,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.muted,
  },
  scopeChipLabelOn: {
    color: colors.paper,
  },
  scopeChipCount: {
    minWidth: 18,
    textAlign: "center",
    fontSize: 10,
    fontFamily: fonts.bold,
    color: colors.ink,
    backgroundColor: colors.paper,
    overflow: "hidden",
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  scopeChipCountOn: {
    color: colors.paper,
    backgroundColor: "rgba(239,231,217,0.2)",
  },
  sectionLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 18,
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: fonts.semibold,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.stamp,
  },
  sectionRule: {
    flex: 1,
    height: 1,
    backgroundColor: colors.rule,
  },
  heroBand: {
    gap: 10,
  },
  heroFeatured: {
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.rule,
    borderTopWidth: 4,
    borderTopColor: colors.stamp,
  },
  heroFeaturedLabel: {
    fontSize: 11,
    fontFamily: fonts.semibold,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.stamp,
  },
  heroFeaturedValue: {
    marginTop: 6,
    fontSize: 32,
    fontFamily: fonts.bold,
    color: colors.ink,
  },
  heroFeaturedHint: {
    marginTop: 4,
    fontSize: 13,
    color: colors.muted,
  },
  heroGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  heroTile: {
    flexGrow: 1,
    flexBasis: "30%",
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  heroTileLabel: {
    fontSize: 10,
    fontFamily: fonts.semibold,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.stamp,
  },
  heroTileValue: {
    marginTop: 4,
    fontSize: 18,
    fontFamily: fonts.bold,
    color: colors.ink,
  },
  healthRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  healthRing: {
    flex: 1,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.md,
    backgroundColor: "#fff",
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  healthRingValue: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.ink,
  },
  healthRingTrack: {
    marginTop: 8,
    width: "100%",
    height: 4,
    backgroundColor: colors.paper,
    overflow: "hidden",
  },
  healthRingFill: {
    height: 4,
  },
  healthRingLabel: {
    marginTop: 6,
    fontSize: 10,
    fontFamily: fonts.semibold,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.muted,
    textAlign: "center",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.paper,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 11,
    color: colors.muted,
    fontFamily: fonts.semibold,
  },
  chipValue: {
    fontSize: 11,
    color: colors.ink,
    fontFamily: fonts.bold,
  },
});

function Spark({ timeline }: { timeline: StatsOverview["timeline"] }) {
  const max = Math.max(
    1,
    ...timeline.map((day) => day.uploads + day.conversions + day.merges + day.ocr_jobs)
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", height: 96, gap: 3, marginTop: 16 }}>
      {timeline.map((day) => {
        const total = day.uploads + day.conversions + day.merges + day.ocr_jobs;
        return (
          <View key={day.date} style={{ flex: 1, height: 96, justifyContent: "flex-end" }}>
            <View style={{ height: Math.max(total ? 6 : 2, (total / max) * 96), backgroundColor: total ? colors.paper : colors.rule, overflow: "hidden" }}>
              {day.uploads ? <View style={{ flex: day.uploads, backgroundColor: colors.ink }} /> : null}
              {day.conversions ? <View style={{ flex: day.conversions, backgroundColor: colors.stamp }} /> : null}
              {day.merges ? <View style={{ flex: day.merges, backgroundColor: colors.forest }} /> : null}
              {day.ocr_jobs ? <View style={{ flex: day.ocr_jobs, backgroundColor: "#7C5A2B" }} /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function StackBar({ parts, total }: { parts: { value: number; color: string }[]; total: number }) {
  return (
    <View style={{ flexDirection: "row", height: 10, backgroundColor: colors.paper, overflow: "hidden" }}>
      {parts.map((part, index) =>
        part.value ? (
          <View key={index} style={{ width: `${(part.value / total) * 100}%`, backgroundColor: part.color }} />
        ) : null
      )}
    </View>
  );
}

function Meter({
  label,
  value,
  total,
  color,
  hint,
  unit,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
  hint?: string;
  unit?: string;
}) {
  const share = total ? Math.min(1, value / total) : 0;
  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <Text style={{ color: colors.ink, textTransform: "capitalize", flex: 1 }}>{label}</Text>
        <Text style={{ color: colors.muted }}>
          {value}
          {unit || ""}
          {hint ? ` · ${hint}` : total && !unit ? ` · ${Math.round(share * 100)}%` : ""}
        </Text>
      </View>
      <View style={{ marginTop: 6, height: 6, backgroundColor: colors.paper }}>
        <View style={{ width: `${Math.max(share * 100, value ? 4 : 0)}%`, height: 6, backgroundColor: color }} />
      </View>
    </View>
  );
}
