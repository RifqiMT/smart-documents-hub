import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { api, type Document, type OcrResult } from "../../lib/api";
import { ViewOriginalButton } from "../../lib/DocumentPreview";
import { formatBytes, formatDate, prettyCategory } from "../../lib/format";
import { colors, fonts } from "../../lib/theme";
import { Button, Card, CardBody, CardHeader, CreditFooter, PageHero, Section, SkeletonHero, SkeletonList } from "../../lib/ui";

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.rule }}>
      <Text style={{ flex: 1, color: colors.muted, fontSize: 12, fontFamily: fonts.semibold, textTransform: "uppercase", letterSpacing: 0.8 }}>
        {label}
      </Text>
      <Text style={{ flex: 1.4, color: colors.ink, fontSize: 14, fontFamily: fonts.regular, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

export default function DocumentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [doc, setDoc] = useState<Document | null>(null);
  const [ocr, setOcr] = useState<OcrResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    api
      .document(id)
      .then(async (item) => {
        setDoc(item);
        if (item.has_ocr) {
          setOcr(await api.ocrResult(item.id));
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load document"));
  }, [id]);

  async function remove() {
    if (!doc) return;
    Alert.alert("Delete file", `Remove ${doc.original_filename} from this workspace?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.deleteDocument(doc.id);
            router.back();
          } catch (err) {
            Alert.alert("Delete", err instanceof Error ? err.message : "Could not delete file");
          }
        },
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: doc?.original_filename || "Details", headerBackTitle: "Library" }} />
      <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ flexGrow: 1, padding: 16, paddingBottom: 20 }}>
        {error ? <Text style={{ color: colors.stamp, marginBottom: 12 }}>{error}</Text> : null}
        {!doc ? (
          <>
            <SkeletonHero />
            <Section>
              <SkeletonList rows={3} />
            </Section>
          </>
        ) : (
          <>
            <PageHero
              kicker={ocr ? prettyCategory(ocr.category) : "Library"}
              title={doc.original_filename}
              description={`${doc.kind} · ${formatBytes(doc.size_bytes)} · ${formatDate(doc.created_at)}`}
            />

            <Section>
            <Card>
              <CardHeader kicker="Details" title="Document metadata" description="File properties, OCR status, and workspace identifiers." />
              <CardBody style={{ paddingTop: 0 }}>
                <DetailRow label="Format" value={doc.extension || "—"} />
                <DetailRow label="MIME" value={doc.mime_type || "—"} />
                <DetailRow label="Kind" value={doc.kind} />
                <DetailRow label="Size" value={formatBytes(doc.size_bytes)} />
                <DetailRow label="Pages" value={doc.page_count != null ? String(doc.page_count) : "—"} />
                <DetailRow label="Added" value={formatDate(doc.created_at)} />
                <DetailRow label="OCR" value={doc.has_ocr ? "Complete" : "Not run"} />
                <DetailRow
                  label="Type"
                  value={doc.ocr_category ? prettyCategory(doc.ocr_category) : doc.has_ocr ? prettyCategory("other") : "Not classified"}
                />
                {ocr ? (
                  <DetailRow
                    label="Confidence"
                    value={`OCR ${Math.round(ocr.confidence * 100)}% · type ${Math.round(ocr.category_confidence * 100)}%`}
                  />
                ) : null}
                <DetailRow label="ID" value={doc.id} />
              </CardBody>
            </Card>
            </Section>

            <Section>
            <Card>
              <CardHeader kicker="Original" title="View in app" description="Open the file without saving a copy to disk." />
              <CardBody>
                <ViewOriginalButton document={doc} />
              </CardBody>
            </Card>
            </Section>

            {ocr ? (
              <Section>
              <Card>
                <CardHeader
                  kicker="Extraction"
                  title={prettyCategory(ocr.category)}
                  description={`${ocr.word_count} words · ${Math.round(ocr.completeness * 100)}% complete`}
                />
                <CardBody style={{ paddingTop: 0 }}>
                  <Text style={{ color: colors.ink, fontSize: 13, lineHeight: 20, fontFamily: fonts.regular }} numberOfLines={12}>
                    {typeof ocr.extracted?.summary === "string"
                      ? ocr.extracted.summary
                      : ocr.raw_text.slice(0, 480) || "Structured fields were extracted from this file."}
                  </Text>
                </CardBody>
              </Card>
              </Section>
            ) : (
              <Section>
              <Card padded>
                <Text style={{ color: colors.muted, fontFamily: fonts.regular, lineHeight: 20 }}>
                  No OCR result yet. Run extraction from the OCR tab if this is a scan or image.
                </Text>
                <Button label="Run OCR" tone="ink" onPress={() => router.push("/(tabs)/ocr")} style={{ marginTop: 14 }} />
              </Card>
              </Section>
            )}

            <Section>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button label="Ask about file" tone="stamp" onPress={() => router.push("/(tabs)/ask")} style={{ flex: 1 }} />
              <Button label="Delete" tone="ghost" onPress={() => void remove()} style={{ flex: 1 }} />
            </View>
            </Section>
          </>
        )}
        <CreditFooter />
      </ScrollView>
    </>
  );
}
