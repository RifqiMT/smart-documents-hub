import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { api, type Document, type OcrResult } from "../../lib/api";
import { captureDocument, pickDocuments, pickPhotos } from "../../lib/pick";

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
      setResult(await api.ocrResult(doc.id));
    } catch (err) {
      Alert.alert("OCR failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#EFE7D9" }} contentContainerStyle={{ padding: 20 }}>
      <Text style={{ fontSize: 28, fontFamily: "Georgia" }}>OCR</Text>
      <Text style={{ marginTop: 8, color: "#5C564E" }}>
        Extract and categorize any document: passports, invoices, statements, receipts, cards, mail,
        contracts, medical notes, training material, and more.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <Action
          label="File"
          onPress={async () => {
            const files = await pickDocuments();
            if (files[0]) await ingest(files[0].uri, files[0].name, files[0].mime);
          }}
        />
        <Action
          label="Photo"
          onPress={async () => {
            const files = await pickPhotos();
            if (files[0]) await ingest(files[0].uri, files[0].name, files[0].mime);
          }}
        />
        <Action
          label="Camera"
          onPress={async () => {
            const file = await captureDocument();
            if (file) await ingest(file.uri, file.name, file.mime);
          }}
        />
      </View>
      {doc ? <Text style={{ marginTop: 16 }}>{doc.original_filename}</Text> : null}
      <Pressable
        onPress={run}
        disabled={busy || !doc}
        style={{ marginTop: 20, backgroundColor: "#9B2C2C", padding: 14, opacity: doc ? 1 : 0.5 }}
      >
        <Text style={{ color: "#EFE7D9", textAlign: "center" }}>{busy ? "Reading…" : "Extract & categorize"}</Text>
      </Pressable>
      {result ? (
        <View style={{ marginTop: 20, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8", padding: 14 }}>
          <Text style={{ color: "#9B2C2C", textTransform: "uppercase", letterSpacing: 1 }}>{result.category.replace(/_/g, " ")}</Text>
          <Text style={{ marginTop: 8 }}>
            Confidence {Math.round(result.confidence * 100)}% · completeness {Math.round(result.completeness * 100)}% ·{" "}
            {result.word_count} words · {result.language}
          </Text>
          {Object.entries(
            (result.extracted?.information as Record<string, unknown> | undefined) || result.fields
          ).map(([key, value]) => (
            <Text key={key} style={{ marginTop: 6 }}>
              {key}: {Array.isArray(value) ? value.join(", ") : String(value)}
            </Text>
          ))}
          {Array.isArray(result.extracted?.contents)
            ? (result.extracted.contents as { heading?: string; text?: string }[]).map((section, index) => (
                <Text key={`c-${index}`} style={{ marginTop: 10, lineHeight: 20 }}>
                  {section.heading ? `${section.heading}\n` : ""}
                  {section.text || ""}
                </Text>
              ))
            : null}
          {Array.isArray(result.extracted?.unlabeled)
            ? (result.extracted.unlabeled as string[]).map((item, index) => (
                <Text key={`u-${index}`} style={{ marginTop: 8, lineHeight: 20 }}>
                  {item}
                </Text>
              ))
            : null}
          <Text style={{ marginTop: 16, fontFamily: "Georgia", fontSize: 18 }}>JSON</Text>
          <Text style={{ marginTop: 8, fontSize: 12, lineHeight: 18 }}>
            {JSON.stringify(result.extracted || result.fields, null, 2)}
          </Text>
          <Text style={{ marginTop: 16, lineHeight: 20 }}>{result.raw_text}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ borderWidth: 1, borderColor: "#1A1714", paddingVertical: 10, paddingHorizontal: 14 }}>
      <Text>{label}</Text>
    </Pressable>
  );
}
