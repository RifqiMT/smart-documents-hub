"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DocumentAi } from "../../DocumentAi";
import { DocumentPractice } from "../../DocumentPractice";
import { api, downloadDocument, downloadExtractedJson, type Document, type OcrResult } from "@/lib/api";
import { Alert, Card, PageHeader, SkeletonDetail } from "@/components/ui";
import { DELETE_FILE_DETAIL, useConfirm } from "@/components/ConfirmDialog";
import { DocumentDetailsCard } from "@/components/DocumentDetails";
import { DocumentViewer } from "@/components/DocumentViewer";
import { displayExtracted, formatBytes, formatDate, pct, prettyCategory } from "@/lib/format";

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const [doc, setDoc] = useState<Document | null>(null);
  const [ocr, setOcr] = useState<OcrResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    api
      .document(params.id)
      .then(async (item) => {
        setDoc(item);
        if (item.has_ocr) {
          setOcr(await api.ocrResult(item.id));
        }
      })
      .catch((err) => setError(err.message));
  }, [params.id]);

  async function remove() {
    if (!doc) return;
    const ok = await confirm({
      title: "Delete file",
      confirmLabel: "Delete file",
      tone: "danger",
      detail: DELETE_FILE_DETAIL,
      message: (
        <>
          Remove <span className="font-semibold text-ink">{doc.original_filename}</span> from this workspace?
        </>
      ),
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api.deleteDocument(doc.id);
      router.push("/app/documents");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete file");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <Alert>{error}</Alert>;
  if (!doc) return <SkeletonDetail />;

  return (
    <div>
      <PageHeader
        kicker={ocr ? prettyCategory(ocr.category) : "Library"}
        title={doc.original_filename}
        description={`${ocr ? prettyCategory(ocr.category) + " · " : ""}${doc.kind} · ${formatBytes(doc.size_bytes)} · ${formatDate(doc.created_at)}`}
        actions={
          <>
            <Link href="/app/documents" className="btn-ghost">
              Back to library
            </Link>
            <button className="btn-ghost" onClick={() => downloadDocument(doc.id, doc.original_filename)}>
              Download original
            </button>
            <button className="btn-stamp px-3 py-2 text-sm disabled:opacity-50" disabled={busy} onClick={() => void remove()}>
              {busy ? "Deleting…" : "Delete"}
            </button>
          </>
        }
      />
      <Card className="mt-6" kicker="Details" title="Document metadata" description="File properties, OCR status, and workspace identifiers.">
        <DocumentDetailsCard doc={doc} ocr={ocr} />
      </Card>
      <Card className="mt-6" flush kicker="Original" title={doc.original_filename} description="Viewed in the workspace. Download only if you need a copy.">
        <DocumentViewer document={doc} className="rounded-none" />
      </Card>
      {ocr ? (
        <Card
          className="mt-6"
          kicker="Document type"
          title={prettyCategory(ocr.category)}
          description={
            <>
              {typeof ocr.extracted?.summary === "string" ? ocr.extracted.summary : prettyCategory(ocr.category)}
              {" · "}
              Type confidence {pct(ocr.category_confidence)} · OCR {pct(ocr.confidence)} · completeness {pct(ocr.completeness)} ·{" "}
              {ocr.word_count} words
            </>
          }
          actions={
            <button className="btn-ghost px-3 py-1.5" onClick={() => downloadExtractedJson(doc.id, doc.original_filename)}>
              Download JSON
            </button>
          }
        >
          <pre className="max-h-96 overflow-auto whitespace-pre rounded-lg bg-paper/70 p-4 text-[13px]">
            {JSON.stringify(displayExtracted(ocr), null, 2)}
          </pre>
        </Card>
      ) : (
        <p className="mt-6 text-sm text-ink/60">No OCR result yet. Run it from the OCR desk if the file is a scan.</p>
      )}
      <div className="mt-6">
        <DocumentAi documentId={doc.id} filename={doc.original_filename} />
        <DocumentPractice documentId={doc.id} filename={doc.original_filename} embedded />
      </div>
    </div>
  );
}
