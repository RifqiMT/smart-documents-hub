import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { api, type Document } from "../../lib/api";
import { formatBytes, formatDate, prettyCategory } from "../../lib/format";
import {
  DEFAULT_LIBRARY_FILTERS,
  filterDocuments,
  hasActiveLibraryFilters,
  kindLabel,
  formatLabel,
  libraryFilterOptions,
  activeLibraryFilterCount,
  summarizeActiveLibraryFilters,
  type LibraryFilters,
  type LibraryOcrFilter,
  type LibrarySort,
  SORT_LABELS,
} from "../../lib/libraryFilters";
import { colors, fonts } from "../../lib/theme";
import { Button, Card, CardBody, CardFoot, CardHeader, FileMark, PageHero, Screen, Section, SkeletonList } from "../../lib/ui";

function NativeSelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const active = value !== options[0]?.value;
  return (
    <View
      style={{
        flex: 1,
        minWidth: "46%",
        borderWidth: 1,
        borderColor: active ? "rgba(26,23,20,0.28)" : colors.rule,
        borderRadius: 12,
        backgroundColor: colors.white,
        paddingHorizontal: 12,
        paddingVertical: 10,
      }}
    >
      <Text style={{ fontSize: 10, fontFamily: fonts.semibold, letterSpacing: 0.8, color: colors.muted, textTransform: "uppercase" }}>
        {label}
      </Text>
      <View style={{ marginTop: 4, flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              style={{
                borderRadius: 999,
                borderWidth: 1,
                borderColor: selected ? colors.ink : colors.rule,
                backgroundColor: selected ? colors.ink : colors.paper,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text style={{ color: selected ? colors.paper : colors.ink, fontSize: 11, fontFamily: fonts.semibold }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function LibraryFiltersPanel({
  docs,
  filters,
  onChange,
  resultCount,
  totalCount,
}: {
  docs: Document[];
  filters: LibraryFilters;
  onChange: (next: LibraryFilters) => void;
  resultCount: number;
  totalCount: number;
}) {
  const options = libraryFilterOptions(docs);
  const active = hasActiveLibraryFilters(filters);
  const facetCount = activeLibraryFilterCount(filters);
  const summary = summarizeActiveLibraryFilters(filters);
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

  const kindOptions = [
    { value: "all", label: "All" },
    ...options.kinds.map((kind) => ({ value: kind, label: kindLabel(kind) })),
  ];
  const formatOptions = [
    { value: "all", label: "All" },
    ...options.formats.map((format) => ({ value: format, label: formatLabel(format) })),
  ];
  const typeOptions = [
    { value: "all", label: "All" },
    ...(options.hasUnclassified ? [{ value: "unclassified", label: "Not classified" }] : []),
    ...options.categories.map((category) => ({ value: category, label: prettyCategory(category) })),
  ];
  const ocrOptions = [
    { value: "all", label: "All" },
    { value: "yes", label: "With OCR" },
    { value: "no", label: "No OCR" },
  ];
  const sortOptions = (Object.keys(SORT_LABELS) as LibrarySort[]).map((key) => ({
    value: key,
    label: SORT_LABELS[key],
  }));

  return (
    <View style={{ paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.rule }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            borderWidth: 1,
            borderColor: colors.rule,
            borderRadius: 12,
            backgroundColor: colors.paper,
            paddingHorizontal: 10,
            minHeight: 44,
          }}
        >
          <Ionicons name="search" size={16} color={colors.muted} />
          <TextInput
            value={filters.query}
            onChangeText={(query) => patch({ query })}
            placeholder="Search files…"
            placeholderTextColor={colors.muted}
            style={{
              flex: 1,
              paddingHorizontal: 8,
              paddingVertical: 10,
              fontFamily: fonts.regular,
              fontSize: 14,
              color: colors.ink,
            }}
            clearButtonMode="while-editing"
          />
        </View>
        <Pressable
          onPress={() => setOpen((prev) => !prev)}
          style={{
            minHeight: 44,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: open || facetCount > 0 ? "rgba(26,23,20,0.28)" : colors.rule,
            backgroundColor: colors.white,
            paddingHorizontal: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Ionicons name="options-outline" size={16} color={colors.ink} />
          <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: colors.ink }}>Filters</Text>
          {facetCount > 0 ? (
            <View
              style={{
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: colors.stamp,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 4,
              }}
            >
              <Text style={{ color: colors.paper, fontSize: 10, fontFamily: fonts.bold }}>{facetCount}</Text>
            </View>
          ) : null}
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color={colors.muted} />
        </Pressable>
      </View>

      {!open && summary.length > 0 ? (
        <View style={{ marginTop: 10, flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          {summary.map((chip) => (
            <Pressable
              key={chip.key}
              onPress={() => clearFacet(chip.key)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: colors.rule,
                backgroundColor: colors.white,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text style={{ fontSize: 11, fontFamily: fonts.semibold, color: colors.ink }}>{chip.label}</Text>
              <Ionicons name="close" size={12} color={colors.stamp} />
            </Pressable>
          ))}
          <Pressable onPress={clearAll}>
            <Text style={{ color: colors.stamp, fontFamily: fonts.semibold, fontSize: 12 }}>Clear all</Text>
          </Pressable>
        </View>
      ) : null}

      {open ? (
        <View style={{ marginTop: 12, gap: 10 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <NativeSelectRow label="Kind" value={filters.kind} options={kindOptions} onChange={(kind) => patch({ kind })} />
            {options.formats.length > 0 ? (
              <NativeSelectRow
                label="Format"
                value={filters.format}
                options={formatOptions}
                onChange={(format) => patch({ format })}
              />
            ) : null}
            {options.categories.length > 0 || options.hasUnclassified ? (
              <NativeSelectRow
                label="Type"
                value={filters.category}
                options={typeOptions}
                onChange={(category) => patch({ category })}
              />
            ) : null}
            <NativeSelectRow
              label="OCR"
              value={filters.ocr}
              options={ocrOptions}
              onChange={(ocr) => patch({ ocr: ocr as LibraryOcrFilter })}
            />
            <NativeSelectRow
              label="Sort"
              value={filters.sort}
              options={sortOptions}
              onChange={(sort) => patch({ sort: sort as LibrarySort })}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ color: colors.muted, fontSize: 12, fontFamily: fonts.regular }}>
              Showing {resultCount}
              {resultCount !== totalCount ? ` of ${totalCount}` : ""} {totalCount === 1 ? "document" : "documents"}
            </Text>
            {active ? (
              <Pressable onPress={clearAll}>
                <Text style={{ color: colors.stamp, fontFamily: fonts.semibold, fontSize: 12 }}>Clear all</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : (
        <Text style={{ marginTop: 8, color: colors.muted, fontSize: 12, fontFamily: fonts.regular }}>
          Showing {resultCount}
          {resultCount !== totalCount ? ` of ${totalCount}` : ""} {totalCount === 1 ? "document" : "documents"}
        </Text>
      )}
    </View>
  );
}

function TypeBadge({ category, hasOcr }: { category?: string | null; hasOcr: boolean }) {
  const label = category ? prettyCategory(category) : hasOcr ? prettyCategory("other") : "";
  if (!label) return null;
  return (
    <View
      style={{
        alignSelf: "flex-start",
        maxWidth: "100%",
        backgroundColor: "rgba(45,90,61,0.1)",
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 3,
      }}
    >
      <Text
        numberOfLines={1}
        style={{ color: colors.forest, fontSize: 10, fontFamily: fonts.semibold, letterSpacing: 0.6, textTransform: "uppercase" }}
      >
        {label}
      </Text>
    </View>
  );
}

function CheckMark({ checked }: { checked: boolean }) {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: checked ? colors.ink : colors.rule,
        backgroundColor: checked ? colors.ink : colors.white,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {checked ? <Text style={{ color: colors.paper, fontSize: 12, fontFamily: fonts.bold }}>✓</Text> : null}
    </View>
  );
}

export default function LibraryScreen() {
  const router = useRouter();
  const [docs, setDocs] = useState<Document[]>([]);
  const [filters, setFilters] = useState<LibraryFilters>(DEFAULT_LIBRARY_FILTERS);
  const [selected, setSelected] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  const filteredDocs = useMemo(() => filterDocuments(docs, filters), [docs, filters]);
  const filteredIds = useMemo(() => new Set(filteredDocs.map((doc) => doc.id)), [filteredDocs]);
  const filtersActive = hasActiveLibraryFilters(filters);

  async function load() {
    try {
      setDocs(await api.documents());
      setSelected([]);
      setSelecting(false);
    } catch (err) {
      Alert.alert("Library", err instanceof Error ? err.message : "Could not load files");
    } finally {
      setLoaded(true);
      setRefreshing(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [])
  );

  useEffect(() => {
    setSelected((prev) => prev.filter((id) => filteredIds.has(id)));
  }, [filteredIds]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const allSelected = filteredDocs.length > 0 && selected.length === filteredDocs.length;

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function toggleAll() {
    setSelected(allSelected ? [] : filteredDocs.map((doc) => doc.id));
  }

  function enterSelect(id?: string) {
    setSelecting(true);
    if (id) setSelected([id]);
  }

  function exitSelect() {
    setSelecting(false);
    setSelected([]);
  }

  function confirmDelete(ids: string[]) {
    if (!ids.length) return;
    const label = ids.length === 1 ? "1 file" : `${ids.length} files`;
    Alert.alert("Delete from library", `Remove ${label}? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => void removeMany(ids),
      },
    ]);
  }

  async function removeMany(ids: string[]) {
    setBusy(true);
    try {
      await api.deleteDocuments(ids);
      const removed = new Set(ids);
      setDocs((prev) => prev.filter((doc) => !removed.has(doc.id)));
      setSelected([]);
      setSelecting(false);
    } catch (err) {
      Alert.alert("Delete", err instanceof Error ? err.message : "Could not delete files");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }}>
      <PageHero
        kicker="Workspace"
        title="Library"
        description="Every original, converted PDF, and merged packet. Select files to delete more than one at a time."
        highlights={["Search & filter", "Select many", "Delete"]}
      />

      {!loaded ? (
        <Section>
          <SkeletonList rows={5} />
        </Section>
      ) : docs.length === 0 ? (
        <Section>
          <Card style={{ marginTop: 4 }} padded>
            <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.ink }}>Library is empty</Text>
            <Text style={{ marginTop: 8, color: colors.muted, lineHeight: 20, fontFamily: fonts.regular }}>
              Convert, merge, or extract a file and it will land here.
            </Text>
            <Pressable onPress={() => router.push("/(tabs)/convert")} style={{ marginTop: 16 }}>
              <Text style={{ color: colors.stamp, fontFamily: fonts.semibold, textDecorationLine: "underline" }}>Convert a file</Text>
            </Pressable>
          </Card>
        </Section>
      ) : (
        <Section>
          <Card>
            <CardHeader
              kicker="Files"
              title="In this workspace"
              description={
                selecting
                  ? `${selected.length} of ${filteredDocs.length} selected`
                  : filtersActive
                    ? `${filteredDocs.length} of ${docs.length} ${docs.length === 1 ? "document" : "documents"} match your filters`
                    : `${docs.length} ${docs.length === 1 ? "document" : "documents"} ready to inspect.`
              }
            />
            <LibraryFiltersPanel
              docs={docs}
              filters={filters}
              onChange={setFilters}
              resultCount={filteredDocs.length}
              totalCount={docs.length}
            />
            <CardBody style={{ paddingTop: 0, paddingHorizontal: 14, paddingBottom: 12 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 4 }}>
                {selecting ? (
                  <>
                    <Button label={allSelected ? "Clear all" : "Select all shown"} tone="ghost" onPress={toggleAll} disabled={busy || !filteredDocs.length} />
                    <Button label="Done" tone="ghost" onPress={exitSelect} disabled={busy} />
                  </>
                ) : (
                  <Button label="Select" tone="ghost" onPress={() => enterSelect()} />
                )}
              </View>
            </CardBody>
            <CardBody style={{ paddingTop: 0, paddingHorizontal: 0, paddingBottom: 0 }}>
              {filteredDocs.length === 0 ? (
                <View style={{ paddingHorizontal: 14, paddingVertical: 28, alignItems: "center" }}>
                  <Text style={{ fontFamily: fonts.semibold, color: colors.ink, fontSize: 15 }}>No files match these filters</Text>
                  <Text style={{ marginTop: 6, color: colors.muted, fontSize: 13, textAlign: "center", lineHeight: 18 }}>
                    Try clearing a filter or broadening your search.
                  </Text>
                  <Pressable onPress={() => setFilters({ ...DEFAULT_LIBRARY_FILTERS })} style={{ marginTop: 14 }}>
                    <Text style={{ color: colors.stamp, fontFamily: fonts.semibold }}>Clear filters</Text>
                  </Pressable>
                </View>
              ) : (
              filteredDocs.map((doc, index) => {
                const active = selectedSet.has(doc.id);
                return (
                  <Pressable
                    key={doc.id}
                    onPress={() => {
                      if (selecting) toggle(doc.id);
                      else router.push(`/document/${doc.id}`);
                    }}
                    onLongPress={() => enterSelect(doc.id)}
                    delayLongPress={280}
                    style={({ pressed }) => [
                      {
                        paddingHorizontal: 14,
                        paddingVertical: 14,
                        borderTopWidth: index === 0 ? 0 : 1,
                        borderTopColor: colors.rule,
                        backgroundColor: active ? "rgba(45,90,61,0.08)" : pressed ? colors.paper : colors.white,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                      {selecting ? <CheckMark checked={active} /> : null}
                      <FileMark extension={doc.extension} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={2} style={{ fontFamily: fonts.semibold, color: colors.ink, fontSize: 15, lineHeight: 20 }}>
                          {doc.original_filename}
                        </Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 8 }}>
                          <TypeBadge category={doc.ocr_category} hasOcr={doc.has_ocr} />
                          {doc.has_ocr ? (
                            <Text style={{ color: colors.forest, fontSize: 10, fontFamily: fonts.semibold, letterSpacing: 0.6, textTransform: "uppercase" }}>
                              OCR
                            </Text>
                          ) : null}
                        </View>
                        <Text style={{ marginTop: 6, color: colors.muted, fontSize: 12, fontFamily: fonts.regular }}>
                          {doc.kind} · {formatBytes(doc.size_bytes)} · {formatDate(doc.created_at)}
                        </Text>
                      </View>
                    </View>
                    {!selecting ? (
                      <Text style={{ marginTop: 10, color: colors.stamp, fontFamily: fonts.semibold, fontSize: 13 }}>Open details</Text>
                    ) : null}
                  </Pressable>
                );
              })
              )}
            </CardBody>
            {selecting ? (
              <CardFoot>
                <Button
                  label={busy ? "Deleting…" : selected.length ? `Delete ${selected.length}` : "Delete selected"}
                  tone="stamp"
                  onPress={() => confirmDelete(selected)}
                  disabled={busy || !selected.length}
                />
              </CardFoot>
            ) : null}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
