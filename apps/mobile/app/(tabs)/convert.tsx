import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { api, type Document, type Job } from "../../lib/api";
import { captureDocument, pickDocuments, pickPhotos, type PickedFile } from "../../lib/pick";

const TARGETS = [
  { id: "pdf", label: "PDF" },
  { id: "docx", label: "Word" },
  { id: "txt", label: "Text" },
  { id: "html", label: "HTML" },
  { id: "xlsx", label: "Excel" },
  { id: "pptx", label: "PowerPoint" },
  { id: "png", label: "PNG" },
  { id: "jpeg", label: "JPEG" },
] as const;

export default function ConvertScreen() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [target, setTarget] = useState<(typeof TARGETS)[number]["id"]>("pdf");
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);

  async function uploadAll(files: PickedFile[]) {
    setBusy(true);
    try {
      const uploaded: Document[] = [];
      for (const file of files) {
        const batch = await api.upload(file.uri, file.name, file.mime);
        uploaded.push(...batch);
      }
      setDocs((prev) => [...uploaded, ...prev]);
    } catch (err) {
      Alert.alert("Upload failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  async function convert() {
    if (!docs.length) return;
    setBusy(true);
    try {
      setJob(await api.convert(docs.map((d) => d.id), target));
    } catch (err) {
      Alert.alert("Convert failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  const targetLabel = TARGETS.find((item) => item.id === target)?.label || "PDF";

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#EFE7D9" }} contentContainerStyle={{ padding: 20 }}>
      <Text style={{ fontSize: 28, fontFamily: "Georgia" }}>Convert</Text>
      <Text style={{ marginTop: 8, color: "#5C564E" }}>
        Convert images and office files to PDF, or export PDF files to Word, text, HTML, Excel,
        PowerPoint, or images.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <Action label="Files" onPress={async () => uploadAll(await pickDocuments())} />
        <Action label="Photos" onPress={async () => uploadAll(await pickPhotos())} />
        <Action
          label="Camera"
          onPress={async () => {
            const file = await captureDocument();
            if (file) await uploadAll([file]);
          }}
        />
      </View>
      {docs.map((doc) => (
        <Text key={doc.id} style={{ marginTop: 10 }}>
          {doc.original_filename}
        </Text>
      ))}
      <Text style={{ marginTop: 20, textTransform: "uppercase", letterSpacing: 1, color: "#5C564E" }}>
        Output format
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        {TARGETS.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setTarget(item.id)}
            style={{
              borderWidth: 1,
              borderColor: "#1A1714",
              paddingVertical: 8,
              paddingHorizontal: 12,
              backgroundColor: target === item.id ? "#1A1714" : "transparent",
            }}
          >
            <Text style={{ color: target === item.id ? "#EFE7D9" : "#1A1714" }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={convert} disabled={busy || !docs.length} style={primary}>
        <Text style={{ color: "#EFE7D9", textAlign: "center" }}>
          {busy ? "Working…" : `Convert to ${targetLabel}`}
        </Text>
      </Pressable>
      {job ? (
        <Text style={{ marginTop: 16 }}>
          Job {job.status}
          {job.error_message ? ` — ${job.error_message}` : ""}
          {job.output_document_id ? " — file ready in the web library for download." : ""}
        </Text>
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

const primary = { marginTop: 20, backgroundColor: "#9B2C2C", padding: 14 } as const;
