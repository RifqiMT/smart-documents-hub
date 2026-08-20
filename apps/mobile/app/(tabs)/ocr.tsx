import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { api, type Document, type OcrResult } from "../../lib/api";
import { captureDocument, pickDocuments, pickPhotos } from "../../lib/pick";
import { prettyCategory, rankedCategoryScores } from "../../lib/format";
import { colors, fonts } from "../../lib/theme";
import { ViewOriginalButton } from "../../lib/DocumentPreview";
import { Button, Card, CardBody, CardHeader, FileRow, BusyLabel, PageHero, Screen, Section, StepLabel, UploadBar } from "../../lib/ui";

export default function OcrScreen() {
  const [doc, setDoc] = useState<Document | null>(null);
  const [result, setResult] = useState<OcrResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function ingest(uri: string, name: string, mime: string) {
    setBusy(true);
    setResult(null);
    try {
      const [uploaded] = await api.upload(uri, name, mime);
      setDoc(uploaded);
    } catch (err) {
      Alert.alert("Upload failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    if (!doc) return;
    setBusy(true);
    try {
      const job = await api.ocr(doc.id);
      if (job.status === "failed") throw new Error(job.error_message || "OCR failed");
      const ocr = await api.ocrResult(doc.id);
      setResult(ocr);
      setDoc({ ...doc, has_ocr: true, ocr_category: ocr.category });
    } catch (err) {
      Alert.alert("OCR failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  const mix = rankedCategoryScores(result?.category_scores);

  return (
    <Screen>
      <PageHero
        kicker="OCR"
        title="Extract & classify"
        description="Extract structured information from scans and office files, then classify the document type."
        highlights={["Passports & IDs", "Invoices", "Bank statements", "JSON export"]}
        steps={["Upload a file", "Extract", "Review result"]}
      />

      <Section>
        <StepLabel n={1} label="Files" />
        <UploadBar
          disabled={busy}
          onFiles={async () => {
            const files = await pickDocuments();
            if (files[0]) await ingest(files[0].uri, files[0].name, files[0].mime);
          }}
          onPhotos={async () => {
            const files = await pickPhotos();
            if (files[0]) await ingest(files[0].uri, files[0].name, files[0].mime);
          }}
          onCamera={async () => {
            const file = await captureDocument();
            if (file) await ingest(file.uri, file.name, file.mime);
          }}
        />
        {doc ? (
          <Card style={{ marginTop: 14 }}>
            <CardHeader
              kicker="File"
              title={doc.original_filename}
              description={doc.ocr_category ? prettyCategory(doc.ocr_category) : undefined}
            />
            <CardBody style={{ paddingTop: 0 }}>
              <FileRow
                filename={doc.original_filename}
                extension={doc.extension}
                meta={
                  <View style={{ marginTop: 6 }}>
                    <ViewOriginalButton document={doc} />
                  </View>
                }
              />
            </CardBody>
          </Card>
        ) : null}
      </Section>

      <Section>
        <StepLabel n={2} label="Extract" />
        <Button label={busy ? "Reading…" : "Extract & categorize"} onPress={run} disabled={busy || !doc} />
        {busy ? <BusyLabel label="Reading and classifying…" /> : null}
      </Section>
      {result ? (
        <Section>
          <StepLabel n={3} label="Result" />
          <Card>
          <CardHeader
            kicker="Document type"
            title={prettyCategory(result.category)}
            description={`Type confidence ${Math.round(result.category_confidence * 100)}% · OCR ${Math.round(result.confidence * 100)}% · completeness ${Math.round(result.completeness * 100)}% · ${result.word_count} words · ${result.language}`}
          />
          <CardBody>
          {mix.length > 1 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {mix.map((row) => (
                <View
                  key={row.name}
                  style={{
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    backgroundColor: row.name === result.category ? colors.ink : colors.paper,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      color: row.name === result.category ? colors.paper : colors.ink,
                    }}
                  >
                    {row.label} {Math.round(row.share * 100)}%
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {Object.entries({
            "Document type": prettyCategory(result.category),
            ...((result.extracted?.information as Record<string, unknown> | undefined) || result.fields),
          }).map(([key, value]) => (
            <View key={key} style={{ marginTop: 10, borderBottomWidth: 1, borderBottomColor: colors.rule, paddingBottom: 8 }}>
              <Text style={{ fontSize: 11, color: colors.inactive, textTransform: "uppercase", letterSpacing: 1 }}>{key}</Text>
              <Text style={{ marginTop: 4, color: colors.ink }}>
                {Array.isArray(value) ? value.join(", ") : String(value)}
              </Text>
            </View>
          ))}
          {Array.isArray(result.extracted?.line_items) && result.extracted.line_items.length
            ? (result.extracted.line_items as { description?: string; quantity?: string; unit_price?: string; amount?: string }[]).map(
                (item, index) => (
                  <Text key={`i-${index}`} style={{ marginTop: 8, color: colors.ink }}>
                    {item.description} · {item.quantity}
                    {item.unit_price ? ` × ${item.unit_price}` : ""} · {item.amount}
                  </Text>
                )
              )
            : null}
          {Array.isArray(result.extracted?.contents)
            ? (result.extracted.contents as { heading?: string; text?: string }[]).map((section, index) => (
                <Text key={`c-${index}`} style={{ marginTop: 10, lineHeight: 20, color: colors.ink }}>
                  {section.heading ? `${section.heading}\n` : ""}
                  {section.text || ""}
                </Text>
              ))
            : null}
          {Array.isArray(result.extracted?.unlabeled)
            ? (result.extracted.unlabeled as string[]).map((item, index) => (
                <Text key={`u-${index}`} style={{ marginTop: 8, lineHeight: 20, color: colors.muted }}>
                  {item}
                </Text>
              ))
            : null}
          <Text style={{ marginTop: 16, fontFamily: fonts.bold, fontSize: 18 }}>JSON</Text>
          <Text style={{ marginTop: 8, fontSize: 12, lineHeight: 18, color: colors.ink }}>
            {JSON.stringify(result.extracted || result.fields, null, 2)}
          </Text>
          <Text style={{ marginTop: 16, lineHeight: 20, color: colors.muted }}>{result.raw_text}</Text>
          </CardBody>
        </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
