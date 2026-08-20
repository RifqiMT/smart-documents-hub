"use client";

import { useState } from "react";
import { DocumentList, Uploader } from "../Uploader";
import { FileOutput } from "lucide-react";
import { Alert, BusyOverlay, Card, FeatureSection, JobResultCard, PageHeader } from "@/components/ui";
import { PreviewButton } from "@/components/DocumentViewer";
import { StepLabel } from "@/components/files";
import { api, downloadDocument, type Document, type Job } from "@/lib/api";

const TARGETS = [
  { id: "pdf", label: "PDF" },
  { id: "docx", label: "Word" },
  { id: "txt", label: "Text" },
  { id: "rtf", label: "RTF" },
  { id: "html", label: "HTML" },
  { id: "xlsx", label: "Excel" },
  { id: "pptx", label: "PowerPoint" },
  { id: "png", label: "PNG" },
  { id: "jpeg", label: "JPEG" },
] as const;

export default function ConvertPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [target, setTarget] = useState<(typeof TARGETS)[number]["id"]>("pdf");
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function onUploaded(incoming: Document[]) {
    setDocs((prev) => [...incoming, ...prev]);
    setSelected(incoming.map((d) => d.id));
  }

  async function convert() {
    if (!selected.length) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.convert(selected, undefined, target);
      setJob(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Convert failed");
    } finally {
      setBusy(false);
    }
  }

  const outputName =
    (typeof job?.meta?.output_filename === "string" && job.meta.output_filename) ||
    `converted.${target === "jpeg" ? "jpg" : target}`;

  return (
    <div>
      <PageHeader
        kicker="Convert"
        title="Convert documents"
        description="Turn images and office files into PDF, or export PDFs to Word, text, HTML, Excel, PowerPoint, PNG, or JPEG. Outputs are classified automatically so they are ready for Q&A and Practice."
        icon={FileOutput}
        highlights={["PDF", "Word & Excel", "PNG & JPEG", "Multi-source"]}
        steps={["Add source files", "Pick output format", "Download or view"]}
      />
      <FeatureSection className="desk" delay={1}>
        <div className="desk-main">
          <StepLabel n={1} label="Files" />
          <div className="mt-2">
            <Uploader label="Add source files" onUploaded={onUploaded} />
            <DocumentList
              documents={docs}
              selected={selected}
              onToggle={(id: string) =>
                setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
              }
            />
          </div>
        </div>
        <aside className="file-rail panel-stack">
          <StepLabel n={2} label="Format" />
          <Card
            kicker="Output"
            title="Choose format"
            description="Pick a target, then convert the selected files."
            footer={
              <button onClick={convert} disabled={busy || !selected.length} className="btn-stamp w-full">
                {busy ? "Converting…" : `Convert to ${TARGETS.find((item) => item.id === target)?.label}`}
              </button>
            }
          >
            <fieldset>
              <legend className="sr-only">Output format</legend>
              <div className="format-grid">
                {TARGETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTarget(item.id)}
                    className={`${target === item.id ? "chip-on" : "chip-off"} py-2.5`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <Alert>{error}</Alert>
            {busy ? <BusyOverlay label="Converting your files…" /> : null}
          </Card>
          {job ? (
            <JobResultCard
              job={job}
              footer={
                job.output_document_id ? (
                  <div className="flex flex-wrap gap-2">
                    <PreviewButton
                      document={{
                        id: job.output_document_id,
                        original_filename: outputName,
                        extension: `.${target === "jpeg" ? "jpg" : target}`,
                      }}
                      className="btn-ink"
                    />
                    <button
                      className="btn-ghost"
                      onClick={() => downloadDocument(job.output_document_id!, outputName)}
                    >
                      Download
                    </button>
                  </div>
                ) : null
              }
            >
              {job.status === "failed" ? null : <p className="text-sm text-ink/65">{outputName}</p>}
            </JobResultCard>
          ) : null}
        </aside>
      </FeatureSection>
    </div>
  );
}
