"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, FileOutput, FileStack, FolderOpen, GraduationCap, Layers, LayoutDashboard, MessageSquareText, ScanText, Settings } from "lucide-react";
import { Alert, FeatureSection, PageHeader, Skeleton, SkeletonStatGrid, SkeletonTable, StatCard } from "@/components/ui";
import { RecentJobsLedger } from "@/components/RecentJobsLedger";
import { api, type Job, type StatsOverview } from "@/lib/api";
import { formatBytes, pct } from "@/lib/format";

const QUICK = [
  { href: "/app/convert", title: "Convert files", body: "PDF, Word, text, HTML, Excel, PowerPoint, PNG and JPEG.", icon: FileOutput },
  { href: "/app/merge", title: "Merge files", body: "Order Word, PNG, JPG and PDF into a single packet.", icon: Layers },
  { href: "/app/ocr", title: "Extract & classify", body: "Read any document type into structured JSON.", icon: ScanText },
  { href: "/app/documents", title: "Library", body: "Browse originals, view details, and download packets.", icon: FolderOpen },
  { href: "/app/ask", title: "Ask about a file", body: "Write a brief, then question the people, dates, and obligations in an imported document.", icon: MessageSquareText },
  { href: "/app/practice", title: "Master a file", body: "Generate questions from an imported document and drill the topics until they stick.", icon: GraduationCap },
  { href: "/app/settings", title: "Language model", body: "Connect Groq with an API key so this workspace can read a file with you.", icon: Settings },
];

export default function OverviewPage() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([api.stats(), api.jobs()])
      .then(([s, j]) => {
        setStats(s);
        setJobs(j.slice(0, 12));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <div>
      <PageHeader
        kicker="Workspace"
        title="Overview"
        description="Convert images and office files to PDF, export PDFs to Word or images, merge packets, and run OCR from one queue."
        icon={LayoutDashboard}
        highlights={["Convert & export", "Merge packets", "OCR classify", "Ask & practice"]}
      />
      <Alert>{error}</Alert>

      {!loaded ? (
        <>
          <SkeletonStatGrid />
          <FeatureSection className="quick-grid mt-6" delay={1}>
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="card p-5">
                <Skeleton className="h-11 w-11 rounded-2xl" />
                <Skeleton className="mt-4 h-6 w-32" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-4/5" />
              </div>
            ))}
          </FeatureSection>
          <FeatureSection className="mt-8">
            <SkeletonTable rows={4} />
          </FeatureSection>
        </>
      ) : (
        <>
      <FeatureSection className="stat-grid" delay={1}>
        <StatCard label="Documents" value={stats?.total_documents ?? 0} icon={FileStack} />
        <StatCard label="PDFs produced" value={stats?.total_pdfs ?? 0} icon={FileOutput} tone="forest" />
        <StatCard label="OCR jobs" value={stats?.total_ocr_jobs ?? 0} icon={ScanText} tone="stamp" />
        <StatCard label="Avg OCR confidence" value={stats ? pct(stats.avg_ocr_confidence) : "—"} icon={GraduationCap} />
      </FeatureSection>

      <FeatureSection className="quick-grid mt-6" delay={2}>
        {QUICK.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="card card-hover group relative block p-4 sm:p-5 md:p-6"
            >
              <span className="card-accent opacity-0 transition duration-200 group-hover:opacity-100" />
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-paper to-white text-stamp ring-1 ring-ink/10">
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <ChevronRight size={16} className="text-ink/25 transition duration-150 group-hover:translate-x-0.5 group-hover:text-ink/60" />
              </div>
              <h3 className="mt-3 text-lg font-bold tracking-tight sm:mt-4 sm:text-xl">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink/65 sm:mt-2">{item.body}</p>
            </Link>
          );
        })}
      </FeatureSection>

      <FeatureSection className="section-stack-lg">
        <RecentJobsLedger
          jobs={jobs}
          storageLabel={stats ? formatBytes(stats.total_storage_bytes) : undefined}
        />
      </FeatureSection>
        </>
      )}
    </div>
  );
}
