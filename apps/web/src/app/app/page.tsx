"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Job, type StatsOverview } from "@/lib/api";
import { formatBytes, formatDate, pct } from "@/lib/format";

export default function OverviewPage() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.stats(), api.jobs()])
      .then(([s, j]) => {
        setStats(s);
        setJobs(j.slice(0, 8));
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div>
      <h1 className="font-serif text-4xl">Overview</h1>
      <p className="mt-2 max-w-2xl text-ink/70">
        Convert images and office files to PDF, export PDFs to Word or images, merge packets, and run OCR from one queue.
      </p>
      {error ? <p className="mt-4 text-stamp">{error}</p> : null}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Documents" value={stats?.total_documents ?? 0} />
        <Stat label="PDFs produced" value={stats?.total_pdfs ?? 0} />
        <Stat label="OCR jobs" value={stats?.total_ocr_jobs ?? 0} />
        <Stat label="Avg OCR confidence" value={stats ? pct(stats.avg_ocr_confidence) : "—"} />
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <Quick href="/app/convert" title="Convert files" body="PDF, Word, text, HTML, Excel, PowerPoint, PNG and JPEG." />
        <Quick href="/app/merge" title="Merge files" body="Order Word, PNG, JPG and PDF into a single packet." />
        <Quick href="/app/ocr" title="Extract & classify" body="Read any document type into structured JSON." />
        <Quick href="/app/ask" title="Ask about a file" body="Write a brief, then question the people, dates, and obligations in an imported document." />
        <Quick href="/app/practice" title="Master a file" body="Generate questions from an imported document and drill the topics until they stick." />
        <Quick href="/app/settings" title="Language model" body="Connect Groq with an API key so this workspace can read a file with you." />
      </div>

      <section className="mt-12">
        <div className="flex items-end justify-between">
          <h2 className="font-serif text-2xl">Recent jobs</h2>
          <p className="text-sm text-ink/50">{stats ? formatBytes(stats.total_storage_bytes) : ""} stored</p>
        </div>
        <div className="mt-4 overflow-hidden border border-ink/10 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#221e1a] text-paper">
              <tr>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">When</th>
                <th className="px-4 py-2 font-medium">Duration</th>
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-ink/50">
                    No jobs yet. Convert a file to populate this ledger.
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr key={job.id} className="border-t border-rule">
                    <td className="px-4 py-2 capitalize">{job.type}</td>
                    <td className="px-4 py-2">{job.status}</td>
                    <td className="px-4 py-2">{formatDate(job.created_at)}</td>
                    <td className="px-4 py-2">{job.duration_ms ? `${job.duration_ms} ms` : "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-ink/10 bg-white px-4 py-5">
      <p className="text-xs uppercase tracking-[0.18em] text-ink/50">{label}</p>
      <p className="mt-2 font-serif text-3xl">{value}</p>
    </div>
  );
}

function Quick({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="block border border-ink/10 bg-white p-5 hover:border-ink">
      <h3 className="font-serif text-xl">{title}</h3>
      <p className="mt-2 text-sm text-ink/65">{body}</p>
    </Link>
  );
}
