"use client";

import { useMemo, useState } from "react";
import { Layers } from "lucide-react";
import { Uploader } from "../Uploader";
import { Alert, BusyOverlay, Card, FeatureSection, JobResultCard, PageHeader } from "@/components/ui";
import { useConfirm } from "@/components/ConfirmDialog";
import { PreviewButton } from "@/components/DocumentViewer";
import { MergePacketBuilder, MergePacketSummary } from "@/components/MergePacketBuilder";
import { api, downloadDocument, type Document, type Job } from "@/lib/api";

export default function MergePage() {
  const confirm = useConfirm();
  const [docs, setDocs] = useState<Document[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function onUploaded(incoming: Document[]) {
    setDocs((prev) => [...prev, ...incoming]);
    setOrder((prev) => [...prev, ...incoming.map((doc) => doc.id)]);
    setJob(null);
  }

  async function remove(id: string) {
    const doc = docs.find((item) => item.id === id);
    const name = doc?.original_filename || "this file";
    const ok = await confirm({
      title: "Remove from packet",
      confirmLabel: "Remove file",
      tone: "neutral",
      message: (
        <>
          Remove <span className="font-semibold text-ink">{name}</span> from the stitch order?
        </>
      ),
    });
    if (!ok) return;
    setDocs((prev) => prev.filter((doc) => doc.id !== id));
    setOrder((prev) => prev.filter((item) => item !== id));
    setJob(null);
  }

  function move(id: string, dir: -1 | 1) {
    setOrder((prev) => {
      const index = prev.indexOf(id);
      const next = index + dir;
      if (index < 0 || next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[next]] = [copy[next], copy[index]];
      return copy;
    });
    setJob(null);
  }

  function reorder(fromIndex: number, toIndex: number) {
    setOrder((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, item);
      return copy;
    });
    setJob(null);
  }

  async function merge() {
    if (order.length < 2) return;
    setBusy(true);
    setError("");
    try {
      setJob(await api.merge(order));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Merge failed");
    } finally {
      setBusy(false);
    }
  }

  const totalBytes = useMemo(
    () =>
      order.reduce((sum, id) => {
        const doc = docs.find((item) => item.id === id);
        return sum + (doc?.size_bytes || 0);
      }, 0),
    [docs, order]
  );

  const ready = order.length >= 2;
  const hasPacket = order.length > 0;

  return (
    <div>
      <PageHeader
        kicker="Merge"
        title="Merge to PDF"
        description="Build one stitched PDF packet in the order you choose. Outputs are classified automatically for Q&A and Practice."
        icon={Layers}
        highlights={["Drag to reorder", "Word & PDF", "Images", "One download"]}
        steps={["Upload sources", "Set stitch order", "Download packet"]}
      />
      <FeatureSection className="desk" delay={1}>
        <div className="desk-main">
          <Card flush kicker="Packet" title="Stitch order" description="Every file you upload joins the packet below. Drag rows or use arrows to reorder.">
            <div className="border-b border-rule/80 bg-paper/35 px-4 py-4 sm:px-5">
              <Uploader
                label={hasPacket ? "Add more files" : "Upload files to merge"}
                compact={hasPacket}
                onUploaded={onUploaded}
              />
            </div>
            <MergePacketBuilder
              documents={docs}
              order={order}
              onReorder={reorder}
              onMove={move}
              onRemove={(id) => void remove(id)}
            />
          </Card>
        </div>

        <aside className="file-rail panel-stack">
          <Card
            kicker="Ready"
            title={ready ? "Merge packet" : "Need more files"}
            description={
              ready
                ? `${order.length} sources will become one PDF in the order shown.`
                : hasPacket
                  ? "Add at least one more file to stitch a packet."
                  : "Upload two or more supported files to begin."
            }
            footer={
              <button onClick={merge} disabled={busy || !ready} className="btn-stamp w-full">
                {busy ? "Stitching…" : ready ? `Merge ${order.length} files to PDF` : "Merge to PDF"}
              </button>
            }
          >
            <MergePacketSummary count={order.length} totalBytes={totalBytes} />
            <Alert>{error}</Alert>
            {busy ? <BusyOverlay label="Stitching your packet…" /> : null}
            {!job && !busy && ready ? (
              <p className="text-sm leading-relaxed text-ink/55">
                The merged PDF appears here when stitching finishes. You can view it in the workspace or download a copy.
              </p>
            ) : null}
          </Card>

          {job ? (
            <JobResultCard
              job={job}
              description={job.status === "failed" ? job.error_message : "Your stitched PDF is ready."}
              footer={
                job.output_document_id ? (
                  <div className="flex flex-wrap gap-2">
                    <PreviewButton
                      document={{ id: job.output_document_id, original_filename: "merged.pdf", extension: ".pdf" }}
                      className="btn-ink"
                    />
                    <button
                      className="btn-ghost"
                      onClick={() => downloadDocument(job.output_document_id!, "merged.pdf")}
                    >
                      Download
                    </button>
                  </div>
                ) : null
              }
            />
          ) : null}
        </aside>
      </FeatureSection>
    </div>
  );
}
