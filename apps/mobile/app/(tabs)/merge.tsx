import { useMemo, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, type Document, type Job } from "../../lib/api";
import { captureDocument, pickDocuments, pickPhotos, type PickedFile } from "../../lib/pick";
import { ViewOriginalButton, previewDocument } from "../../lib/DocumentPreview";
import { formatBytes } from "../../lib/format";
import { colors, fonts } from "../../lib/theme";
import {
  Button,
  Card,
  CardBody,
  CardFoot,
  CardHeader,
  FileRow,
  JobResultCard,
  BusyLabel,
  PageHero,
  Screen,
  Section,
  UploadBar,
} from "../../lib/ui";

const PACKET_FORMATS = ["PDF", "DOCX", "DOC", "XLSX", "PPTX", "PNG", "JPG"];

function PacketEmptyState() {
  return (
    <View
      style={{
        marginHorizontal: 14,
        marginBottom: 14,
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: colors.rule,
        borderRadius: 16,
        backgroundColor: "rgba(255,255,255,0.92)",
        paddingHorizontal: 18,
        paddingVertical: 28,
        alignItems: "center",
      }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          backgroundColor: colors.paper,
          borderWidth: 1,
          borderColor: "rgba(45,90,61,0.18)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="layers-outline" size={24} color={colors.forest} />
      </View>
      <Text style={{ marginTop: 16, fontFamily: fonts.bold, fontSize: 18, color: colors.ink, textAlign: "center" }}>
        Build your stitch order here
      </Text>
      <Text
        style={{
          marginTop: 8,
          fontFamily: fonts.regular,
          fontSize: 14,
          lineHeight: 21,
          color: colors.muted,
          textAlign: "center",
        }}
      >
        Add two or more files above. Each source appears here so you can reorder before merging into one PDF.
      </Text>
      <View style={{ marginTop: 18, width: "100%", gap: 8 }}>
        {[
          ["1", "Add sources", "Word, PDF, images, and office files"],
          ["2", "Set order", "Use the arrows to move rows up or down"],
          ["3", "Stitch packet", "One merged PDF for Q&A and Practice"],
        ].map(([num, title, body]) => (
          <View
            key={num}
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 10,
              borderWidth: 1,
              borderColor: colors.rule,
              borderRadius: 12,
              backgroundColor: colors.white,
              paddingHorizontal: 12,
              paddingVertical: 10,
            }}
          >
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: colors.ink,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: colors.paper, fontFamily: fonts.bold, fontSize: 11 }}>{num}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.semibold, color: colors.ink, fontSize: 13 }}>{title}</Text>
              <Text style={{ marginTop: 2, fontFamily: fonts.regular, color: colors.muted, fontSize: 12, lineHeight: 17 }}>
                {body}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 16, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
        {PACKET_FORMATS.map((format) => (
          <View
            key={format}
            style={{
              borderRadius: 6,
              backgroundColor: colors.paper,
              borderWidth: 1,
              borderColor: colors.rule,
              paddingHorizontal: 8,
              paddingVertical: 3,
            }}
          >
            <Text style={{ fontFamily: fonts.bold, fontSize: 10, color: colors.muted, letterSpacing: 0.6 }}>{format}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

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
      setJob(null);
    } catch (err) {
      Alert.alert("Upload failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  function remove(id: string) {
    setDocs((prev) => prev.filter((doc) => doc.id !== id));
    setJob(null);
  }

  function move(id: string, dir: -1 | 1) {
    setDocs((prev) => {
      const index = prev.findIndex((doc) => doc.id === id);
      const next = index + dir;
      if (index < 0 || next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[next]] = [copy[next], copy[index]];
      return copy;
    });
    setJob(null);
  }

  async function merge() {
    if (docs.length < 2) {
      Alert.alert("Need two files", "Upload at least two sources to stitch a packet.");
      return;
    }
    setBusy(true);
    try {
      setJob(await api.merge(docs.map((doc) => doc.id)));
    } catch (err) {
      Alert.alert("Merge failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  const totalBytes = useMemo(() => docs.reduce((sum, doc) => sum + doc.size_bytes, 0), [docs]);
  const ready = docs.length >= 2;

  return (
    <Screen>
      <PageHero
        kicker="Merge"
        title="Merge to PDF"
        description="Build one stitched PDF in the order below. Outputs are classified automatically for Q&A and Practice."
        highlights={["Reorder sources", "Word & PDF", "One download"]}
        steps={["Upload sources", "Set order", "Merge"]}
      />

      <Section>
        <UploadBar
          disabled={busy}
          onFiles={async () => uploadAll(await pickDocuments())}
          onPhotos={async () => uploadAll(await pickPhotos())}
          onCamera={async () => {
            const file = await captureDocument();
            if (file) await uploadAll([file]);
          }}
        />

        <Card style={{ marginTop: 14 }}>
          <CardHeader
            kicker="Packet"
            title="Stitch order"
            description={
              docs.length
                ? `${docs.length} source${docs.length === 1 ? "" : "s"} · ${formatBytes(totalBytes)}`
                : "Upload two or more files. Use the arrows to reorder before merging."
            }
          />
          <CardBody style={{ paddingTop: 0, paddingHorizontal: 0 }}>
            {docs.length ? (
              docs.map((doc, index) => (
                <FileRow
                  key={doc.id}
                  index={index + 1}
                  filename={doc.original_filename}
                  extension={doc.extension}
                  meta={
                    <View style={{ marginTop: 6, flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={{ fontSize: 12, color: colors.muted, fontFamily: fonts.regular }}>
                        {doc.extension} · {formatBytes(doc.size_bytes)}
                      </Text>
                      <ViewOriginalButton document={doc} />
                    </View>
                  }
                  trailing={
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                      <Pressable
                        onPress={() => move(doc.id, -1)}
                        disabled={index === 0}
                        hitSlop={6}
                        style={{ opacity: index === 0 ? 0.25 : 1, padding: 6 }}
                      >
                        <Ionicons name="chevron-up" size={18} color={colors.ink} />
                      </Pressable>
                      <Pressable
                        onPress={() => move(doc.id, 1)}
                        disabled={index === docs.length - 1}
                        hitSlop={6}
                        style={{ opacity: index === docs.length - 1 ? 0.25 : 1, padding: 6 }}
                      >
                        <Ionicons name="chevron-down" size={18} color={colors.ink} />
                      </Pressable>
                      <Pressable onPress={() => remove(doc.id)} hitSlop={6} style={{ padding: 6 }}>
                        <Ionicons name="close" size={16} color={colors.stamp} />
                      </Pressable>
                    </View>
                  }
                />
              ))
            ) : (
              <PacketEmptyState />
            )}
          </CardBody>
          <CardFoot>
            <Button
              label={busy ? "Stitching…" : ready ? `Merge ${docs.length} files to PDF` : "Merge to PDF"}
              onPress={merge}
              disabled={busy || !ready}
            />
            {busy ? <BusyLabel label="Stitching your packet…" /> : null}
          </CardFoot>
        </Card>
      </Section>

      {job ? (
        <Section>
          <JobResultCard job={job}>
            {job.output_document_id ? (
              <ViewOriginalButton document={previewDocument(job.output_document_id, "merged.pdf", ".pdf", "application/pdf")} />
            ) : (
              <Text style={{ color: colors.muted }}>Waiting for output…</Text>
            )}
          </JobResultCard>
        </Section>
      ) : null}
    </Screen>
  );
}
