"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ChevronDown,
  FileOutput,
  Layers,
  ScanText,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import type { Job } from "@/lib/api";
import { PreviewButton } from "@/components/DocumentViewer";
import { Card, StatusPill } from "@/components/ui";
import { formatDate, formatDurationMs, pct, prettyCategory } from "@/lib/format";

type JobFilter = "all" | "convert" | "merge" | "ocr";

const TYPE_META: Record<
  Job["type"],
  { label: string; href: string; icon: typeof FileOutput; tone: string }
> = {
  convert: {
    label: "Convert",
    href: "/app/convert",
    icon: FileOutput,
    tone: "text-stamp bg-stamp/10 ring-stamp/15",
  },
  merge: {
    label: "Merge",
    href: "/app/merge",
    icon: Layers,
    tone: "text-forest bg-forest/10 ring-forest/15",
  },
  ocr: {
    label: "OCR",
    href: "/app/ocr",
    icon: ScanText,
    tone: "text-ink bg-ink/5 ring-ink/10",
  },
};

function metaString(meta: Record<string, unknown>, key: string): string | null {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value : null;
}

function metaNumber(meta: Record<string, unknown>, key: string): number | null {
  const value = meta[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function jobHeadline(job: Job): string {
  const filename = metaString(job.meta, "output_filename") || metaString(job.meta, "filename");
  if (filename) return filename;
  if (job.type === "ocr") {
    const category = metaString(job.meta, "category");
    return category ? prettyCategory(category) : "Text extraction";
  }
  if (job.type === "merge") {
    const sources = job.input_document_ids.length;
    return sources ? `Packet of ${sources} sources` : "Merged packet";
  }
  const target = metaString(job.meta, "target");
  return target ? `Export to ${target.toUpperCase()}` : "File conversion";
}

function jobSummary(job: Job): string {
  const parts: string[] = [];
  const sources = job.input_document_ids.length;
  if (sources) parts.push(`${sources} source${sources === 1 ? "" : "s"}`);
  const target = metaString(job.meta, "target");
  if (target) parts.push(target.toUpperCase());
  const pages = metaNumber(job.meta, "page_count");
  if (pages != null) parts.push(`${pages} page${pages === 1 ? "" : "s"}`);
  const category = metaString(job.meta, "category");
  if (category) parts.push(prettyCategory(category));
  const provider = metaString(job.meta, "provider");
  if (provider) parts.push(provider);
  const confidence = metaNumber(job.meta, "confidence");
  if (confidence != null) parts.push(`${pct(confidence)} confidence`);
  const words = metaNumber(job.meta, "word_count");
  if (words != null) parts.push(`${words.toLocaleString()} words`);
  return parts.join(" · ") || "Workspace job";
}

function JobTypeMark({ type }: { type: Job["type"] }) {
  const meta = TYPE_META[type];
  const Icon = meta.icon;
  return (
    <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${meta.tone}`}>
      <Icon size={16} strokeWidth={1.75} aria-hidden />
    </span>
  );
}

function JobDetailGrid({ job }: { job: Job }) {
  const rows: { label: string; value: string }[] = [
    { label: "Job id", value: job.id.slice(0, 8) },
    { label: "Sources", value: String(job.input_document_ids.length || "—") },
  ];
  const target = metaString(job.meta, "target");
  if (target) rows.push({ label: "Target", value: target.toUpperCase() });
  const pages = metaNumber(job.meta, "page_count");
  if (pages != null) rows.push({ label: "Pages", value: String(pages) });
  const category = metaString(job.meta, "category");
  if (category) rows.push({ label: "Document type", value: prettyCategory(category) });
  const provider = metaString(job.meta, "provider");
  if (provider) rows.push({ label: "OCR provider", value: provider });
  const confidence = metaNumber(job.meta, "confidence");
  if (confidence != null) rows.push({ label: "Confidence", value: pct(confidence) });
  const words = metaNumber(job.meta, "word_count");
  if (words != null) rows.push({ label: "Words", value: words.toLocaleString() });
  const outputName = metaString(job.meta, "output_filename");
  if (outputName) rows.push({ label: "Output", value: outputName });
  if (job.duration_ms != null) rows.push({ label: "Duration", value: formatDurationMs(job.duration_ms) });
  rows.push({ label: "Queued", value: formatDate(job.created_at) });

  return (
    <dl className="job-detail-grid">
      {rows.map((row) => (
        <div key={row.label} className="job-detail-item">
          <dt>{row.label}</dt>
          <dd title={row.value}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function JobActions({ job }: { job: Job }) {
  const outputId = job.output_document_id;
  const filename = metaString(job.meta, "output_filename") || "output.pdf";
  const extension = filename.includes(".") ? `.${filename.split(".").pop()}` : ".pdf";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {outputId ? (
        <>
          <PreviewButton
            document={{ id: outputId, original_filename: filename, extension }}
            className="btn-ghost min-h-8 px-2.5 py-1 text-xs"
          />
          <Link href={`/app/documents/${outputId}`} className="btn-ghost min-h-8 px-2.5 py-1 text-xs">
            Open in library
          </Link>
        </>
      ) : null}
      {job.type === "ocr" && job.input_document_ids[0] ? (
        <Link href={`/app/documents/${job.input_document_ids[0]}`} className="btn-ghost min-h-8 px-2.5 py-1 text-xs">
          Open source
        </Link>
      ) : null}
      <Link href={TYPE_META[job.type].href} className="inline-flex items-center gap-1 text-xs font-semibold text-ink/55 hover:text-ink">
        Run again
        <ExternalLink size={12} strokeWidth={2} aria-hidden />
      </Link>
    </div>
  );
}

function JobRow({
  job,
  open,
  onToggle,
}: {
  job: Job;
  open: boolean;
  onToggle: () => void;
}) {
  const failed = job.status === "failed";

  return (
    <article className={`job-row${open ? " job-row-open" : ""}${failed ? " job-row-failed" : ""}`}>
      <button type="button" className="job-row-main" onClick={onToggle} aria-expanded={open}>
        <JobTypeMark type={job.type} />
        <div className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-semibold tracking-tight">{TYPE_META[job.type].label}</p>
            <StatusPill status={job.status} />
          </div>
          <p className="mt-0.5 truncate text-sm text-ink/75">{jobHeadline(job)}</p>
          <p className="mt-1 truncate text-xs text-ink/50">{jobSummary(job)}</p>
          <p className="mt-1 text-xs text-ink/45 sm:hidden">
            {formatDate(job.created_at)} · {formatDurationMs(job.duration_ms ?? 0)}
          </p>
        </div>
        <div className="job-row-meta">
          <span className="whitespace-nowrap text-xs text-ink/55">{formatDate(job.created_at)}</span>
          <span className="whitespace-nowrap text-xs font-semibold tabular-nums text-ink/70">
            {formatDurationMs(job.duration_ms ?? 0)}
          </span>
        </div>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className={`job-row-chevron${open ? " job-row-chevron-open" : ""}`}
          aria-hidden
        />
      </button>

      {open ? (
        <div className="job-row-detail">
          {failed && job.error_message ? (
            <p className="job-row-error">
              <AlertCircle size={14} strokeWidth={2} aria-hidden />
              {job.error_message}
            </p>
          ) : null}
          <JobDetailGrid job={job} />
          <div className="job-row-actions">
            <JobActions job={job} />
          </div>
        </div>
      ) : null}
    </article>
  );
}

export function RecentJobsLedger({
  jobs,
  storageLabel,
}: {
  jobs: Job[];
  storageLabel?: string;
}) {
  const [filter, setFilter] = useState<JobFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = useMemo(
    () => (filter === "all" ? jobs : jobs.filter((job) => job.type === filter)),
    [jobs, filter]
  );

  const counts = useMemo(() => {
    const next = { all: jobs.length, convert: 0, merge: 0, ocr: 0 };
    for (const job of jobs) next[job.type] += 1;
    return next;
  }, [jobs]);

  const filters: { id: JobFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "convert", label: "Convert" },
    { id: "merge", label: "Merge" },
    { id: "ocr", label: "OCR" },
  ];

  return (
    <Card
      kicker="Queue"
      title="Recent jobs"
      description={
        storageLabel
          ? `${storageLabel} stored · ${jobs.length} latest ${jobs.length === 1 ? "job" : "jobs"}`
          : "Latest convert, merge, and OCR work in this workspace."
      }
      flush
      actions={
        <Link href="/app/stats" className="btn-ghost min-h-9 px-3 py-1.5 text-xs sm:text-sm">
          Full statistics
        </Link>
      }
    >
      {jobs.length === 0 ? (
        <div className="px-4 py-10 text-center sm:px-5">
          <p className="font-semibold text-ink">No jobs yet</p>
          <p className="mt-1.5 text-sm text-ink/55">Convert, merge, or extract a file to populate this ledger.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/app/convert" className="btn-ink">
              Convert a file
            </Link>
            <Link href="/app/ocr" className="btn-ghost">
              Run OCR
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="job-ledger-toolbar">
            <div className="job-ledger-filters" role="tablist" aria-label="Filter jobs by type">
              {filters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  className={`job-ledger-chip${filter === item.id ? " job-ledger-chip-on" : ""}`}
                  onClick={() => setFilter(item.id)}
                  disabled={item.id !== "all" && counts[item.id] === 0}
                >
                  {item.label}
                  <span className="job-ledger-chip-count">{counts[item.id]}</span>
                </button>
              ))}
            </div>
            <p className="job-ledger-showing">
              Showing {filtered.length} of {jobs.length}
            </p>
          </div>

          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-ink/55 sm:px-5">No jobs match this filter.</p>
          ) : (
            <div className="job-ledger-list">
              {filtered.map((job) => (
                <JobRow
                  key={job.id}
                  job={job}
                  open={openId === job.id}
                  onToggle={() => setOpenId((prev) => (prev === job.id ? null : job.id))}
                />
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
