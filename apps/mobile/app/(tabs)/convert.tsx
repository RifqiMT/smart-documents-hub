import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { api, type Document, type Job } from "../../lib/api";
import { captureDocument, pickDocuments, pickPhotos, type PickedFile } from "../../lib/pick";
import { ViewOriginalButton, previewDocument } from "../../lib/DocumentPreview";
import { Button, Card, CardBody, CardFoot, CardHeader, Chip, FileRow, JobResultCard, BusyLabel, PageHero, Screen, Section, StepLabel, UploadBar } from "../../lib/ui";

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
    <Screen>
      <PageHero
        kicker="Convert"
        title="Convert documents"
        description="Turn images and office files into PDF, or export PDFs to Word, text, HTML, Excel, PowerPoint, or images. Outputs are classified automatically for Q&A and Practice."
        highlights={["PDF", "Word & Excel", "PNG & JPEG"]}
        steps={["Add source files", "Pick format", "Open result"]}
      />

      <Section>
        <StepLabel n={1} label="Files" />
        <UploadBar
          disabled={busy}
          onFiles={async () => uploadAll(await pickDocuments())}
          onPhotos={async () => uploadAll(await pickPhotos())}
          onCamera={async () => {
            const file = await captureDocument();
            if (file) await uploadAll([file]);
          }}
        />
        {docs.length ? (
          <Card style={{ marginTop: 14 }}>
            <CardHeader kicker="Queue" title="Source files" description={`${docs.length} ready to convert.`} />
            <CardBody style={{ paddingTop: 0, paddingHorizontal: 0 }}>
              {docs.map((doc) => (
                <FileRow
                  key={doc.id}
                  filename={doc.original_filename}
                  extension={doc.extension}
                  meta={
                    <View style={{ marginTop: 6 }}>
                      <ViewOriginalButton document={doc} />
                    </View>
                  }
                />
              ))}
            </CardBody>
          </Card>
        ) : null}
      </Section>

      <Section>
        <StepLabel n={2} label="Format" />
        <Card style={{ marginTop: 4 }}>
          <CardHeader kicker="Output" title="Choose format" description="Pick a target, then convert the selected files." />
          <CardBody>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {TARGETS.map((item) => (
                <Chip key={item.id} label={item.label} active={target === item.id} onPress={() => setTarget(item.id)} />
              ))}
            </View>
          </CardBody>
          <CardFoot>
            <Button label={busy ? "Working…" : `Convert to ${targetLabel}`} onPress={convert} disabled={busy || !docs.length} />
            {busy ? <BusyLabel label="Converting your files…" /> : null}
          </CardFoot>
        </Card>
      </Section>

      {job ? (
        <Section>
          <JobResultCard job={job}>
            {job.output_document_id ? (
              <ViewOriginalButton
                document={previewDocument(
                  job.output_document_id,
                  `converted.${target === "jpeg" ? "jpg" : target}`,
                  `.${target === "jpeg" ? "jpg" : target}`,
                  target === "pdf" ? "application/pdf" : "application/octet-stream"
                )}
              />
            ) : (
              <Text style={{ color: "#5C564E" }}>Waiting for output…</Text>
            )}
          </JobResultCard>
        </Section>
      ) : null}
    </Screen>
  );
}
