import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { api, type Document, type Job } from "../../lib/api";
import { captureDocument, pickDocuments, pickPhotos, type PickedFile } from "../../lib/pick";

export default function MergeScreen() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);

  async function uploadAll(files: PickedFile[]) {
    setBusy(true);
    try {
      const uploaded: Document[] = [];
      for (const file of files) {
        uploaded.push(...(await api.upload(file.uri, file.name, file.mime)));
      }
      setDocs((prev) => [...prev, ...uploaded]);
    } catch (err) {
      Alert.alert("Upload failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  async function merge() {
    if (docs.length < 2) {
      Alert.alert("Need two files", "Merge requires at least two sources.");
      return;
    }
    setBusy(true);
    try {
      setJob(await api.merge(docs.map((d) => d.id)));
    } catch (err) {
      Alert.alert("Merge failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#EFE7D9" }} contentContainerStyle={{ padding: 20 }}>
      <Text style={{ fontSize: 28, fontFamily: "Georgia" }}>Merge to PDF</Text>
      <Text style={{ marginTop: 8, color: "#5C564E" }}>
        Add Word, PNG, JPG or PDF files in order, then stitch them into one packet.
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
      {docs.map((doc, index) => (
        <Text key={doc.id} style={{ marginTop: 10 }}>
          {index + 1}. {doc.original_filename}
        </Text>
      ))}
      <Pressable onPress={merge} disabled={busy} style={{ marginTop: 20, backgroundColor: "#9B2C2C", padding: 14 }}>
        <Text style={{ color: "#EFE7D9", textAlign: "center" }}>{busy ? "Merging…" : "Merge to PDF"}</Text>
      </Pressable>
      {job ? <Text style={{ marginTop: 16 }}>Job {job.status}</Text> : null}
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
