"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { CheckCircle2, CircleHelp, FolderOpen } from "lucide-react";
import type { Job } from "@/lib/api";

const HERO_POPOVER_WIDTH = 352;

function HeroHelper({
  highlights,
  steps,
  label = "Guide",
  actions,
}: {
  highlights?: string[];
  steps?: string[];
  label?: string;
  actions?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState<{ top: number; left: number; width: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const hasGuide = Boolean(highlights?.length || steps?.length);

  const computePopoverPosition = useCallback((popoverHeight = 280) => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(window.innerWidth - 32, HERO_POPOVER_WIDTH);
    const left = Math.max(16, Math.min(rect.right - width, window.innerWidth - width - 16));
    const belowTop = rect.bottom + 8;
    const fitsBelow = belowTop + popoverHeight <= window.innerHeight - 16;
    const top = fitsBelow ? belowTop : Math.max(16, rect.top - popoverHeight - 8);
    return { top, left, width };
  }, []);

  useEffect(() => setMounted(true), []);

  useLayoutEffect(() => {
    if (!open) {
      setPopoverStyle(null);
      return;
    }
    setPopoverStyle(computePopoverPosition(popoverRef.current?.offsetHeight));
  }, [open, highlights, steps, computePopoverPosition]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onClick(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onLayoutChange() {
      setPopoverStyle(computePopoverPosition(popoverRef.current?.offsetHeight));
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    window.addEventListener("resize", onLayoutChange);
    window.addEventListener("scroll", onLayoutChange, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
      window.removeEventListener("resize", onLayoutChange);
      window.removeEventListener("scroll", onLayoutChange, true);
    };
  }, [open, computePopoverPosition]);

  if (!hasGuide && !actions) return null;

  const popover =
    open && hasGuide && popoverStyle ? (
      <div
        ref={popoverRef}
        className="hero-popover hero-popover-portal"
        role="dialog"
        aria-label={label}
        style={{
          top: popoverStyle.top,
          left: popoverStyle.left,
          width: popoverStyle.width,
        }}
      >
        {highlights?.length ? (
          <div>
            <p className="hero-popover-label">Supports</p>
            <div className="hero-highlights">
              {highlights.map((item) => (
                <span key={item} className="hero-highlight">
                  {item}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        {steps?.length ? (
          <ol className={`hero-steps ${highlights?.length ? "mt-4 border-t border-rule/70 pt-4" : ""}`}>
            {steps.map((item, index) => (
              <li key={item} className="hero-step">
                <span className="hero-step-dot">{index + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    ) : null;

  return (
    <div ref={rootRef} className="hero-helper">
      <div className="hero-helper-bar">
        {actions ? <div className="hero-helper-actions">{actions}</div> : null}
        {hasGuide ? (
          <button
            ref={triggerRef}
            type="button"
            className={`hero-helper-btn${open ? " hero-helper-btn-active" : ""}`}
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label={`${open ? "Hide" : "Show"} ${label.toLowerCase()}`}
            onClick={() => setOpen((value) => !value)}
          >
            <CircleHelp size={15} strokeWidth={2} />
            <span className="hero-helper-btn-label">{label}</span>
          </button>
        ) : null}
      </div>
      {mounted && popover ? createPortal(popover, document.body) : null}
    </div>
  );
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  icon: Icon,
  highlights,
  steps,
  hero = true,
  helperLabel,
}: {
  kicker?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: LucideIcon;
  highlights?: string[];
  steps?: string[];
  hero?: boolean;
  helperLabel?: string;
}) {
  const showGuide = Boolean(highlights?.length || steps?.length);

  const content = (
    <header className="hero-header">
      <div className="hero-top">
        <div className="hero-copy">
          {kicker ? <p className="kicker">{kicker}</p> : null}
          <div className="hero-title-row">
            {Icon ? (
              <span className="hero-title-icon" aria-hidden="true">
                <Icon size={18} strokeWidth={1.75} />
              </span>
            ) : null}
            <h1 className="hero-title">{title}</h1>
          </div>
        </div>
        {actions || showGuide ? (
          <div className="hero-aside">
            <HeroHelper highlights={highlights} steps={steps} label={helperLabel} actions={actions} />
          </div>
        ) : null}
      </div>
      {description ? <div className="hero-desc">{description}</div> : null}
    </header>
  );

  if (!hero) return content;
  return <section className="feature-hero animate-rise">{content}</section>;
}

export function FeatureSection({
  children,
  className = "",
  delay,
}: {
  children: ReactNode;
  className?: string;
  delay?: 1 | 2;
}) {
  const motion = delay === 2 ? "animate-rise-delay-2" : delay === 1 ? "animate-rise-delay-1" : "animate-rise";
  return <section className={`${motion} ${className}`}>{children}</section>;
}

export function Card({
  children,
  className = "",
  padding = true,
  flush = false,
  kicker,
  title,
  description,
  actions,
  footer,
  accent = false,
}: {
  children?: ReactNode;
  className?: string;
  padding?: boolean;
  flush?: boolean;
  kicker?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  accent?: boolean;
}) {
  const headed = Boolean(kicker || title || description || actions);
  return (
    <div className={`card ${!headed && padding ? "p-5 md:p-6" : ""} ${className}`}>
      {accent ? <span className="card-accent" /> : null}
      {headed ? (
        <div className="card-head">
          <div className="min-w-0">
            {kicker ? <p className="card-kicker">{kicker}</p> : null}
            {title ? <h2 className="card-title">{title}</h2> : null}
            {description ? <div className="card-desc">{description}</div> : null}
          </div>
          {actions ? <div className="action-bar shrink-0">{actions}</div> : null}
        </div>
      ) : null}
      {children != null ? (
        headed && !flush ? <div className="card-body">{children}</div> : children
      ) : null}
      {footer ? <div className="card-foot">{footer}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  actions,
}: {
  title: string;
  body: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Card className="mt-6" accent>
      <div className="mx-auto max-w-lg py-6 text-center sm:py-10">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-paper to-white text-stamp ring-1 ring-ink/10">
          <FolderOpen size={24} strokeWidth={1.75} />
        </span>
        <p className="mt-5 text-2xl font-bold tracking-tight md:text-3xl">{title}</p>
        <div className="mt-2.5 text-sm leading-relaxed text-ink/65 md:text-[15px]">{body}</div>
        {actions ? <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div> : null}
      </div>
    </Card>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "forest" | "stamp";
}) {
  const iconTone =
    tone === "forest" ? "text-forest bg-forest/10" : tone === "stamp" ? "text-stamp bg-stamp/10" : "text-ink/70 bg-paper";
  return (
    <div className="card group px-3.5 py-3.5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift sm:px-5 sm:py-5">
      <span className="card-accent opacity-80 transition group-hover:opacity-100" />
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink/50 sm:text-[11px] sm:tracking-[0.14em]">{label}</p>
        {Icon ? (
          <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 sm:rounded-xl ${iconTone}`}>
            <Icon size={15} strokeWidth={1.75} />
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums sm:mt-3 sm:text-3xl md:text-[2rem]">{value}</p>
      {hint ? <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-ink/50 sm:mt-2 sm:text-xs">{hint}</p> : null}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone =
    status === "completed" || status === "ready"
      ? "bg-forest/10 text-forest ring-forest/15"
      : status === "failed"
        ? "bg-stamp/10 text-stamp ring-stamp/15"
        : status === "processing" || status === "queued"
          ? "bg-ink/5 text-ink/70 ring-ink/10"
          : "bg-ink/5 text-ink/60 ring-ink/10";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] ring-1 ${tone}`}>
      {status}
    </span>
  );
}

export function Alert({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "ok" }) {
  if (!children) return null;
  return (
    <p
      className={`mt-4 rounded-lg border px-3 py-2.5 text-sm ${
        tone === "ok" ? "border-forest/20 bg-forest/5 text-forest" : "border-stamp/20 bg-stamp/5 text-stamp"
      }`}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

function SkeletonHero() {
  return (
    <div className="feature-hero hero-header" aria-busy="true" aria-label="Loading">
      <div className="hero-top">
        <div className="hero-copy space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-2/3 max-w-sm" />
        </div>
        <Skeleton className="h-9 w-24 shrink-0 rounded-lg" />
      </div>
      <Skeleton className="hero-desc h-3.5 w-full max-w-2xl" />
    </div>
  );
}

export function SkeletonStatGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="stat-grid" aria-busy="true" aria-label="Loading statistics">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="card px-4 py-5 sm:px-5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-4 h-9 w-16" />
          <Skeleton className="mt-3 h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card overflow-hidden" aria-busy="true" aria-label="Loading table">
      <div className="card-head space-y-2">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="divide-y divide-rule px-4 py-2">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 py-3">
            <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
            </div>
            <Skeleton className="h-8 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonDesk() {
  return (
    <div className="desk" aria-busy="true" aria-label="Loading workspace">
      <div className="space-y-4">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-52 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function SkeletonDetail() {
  return (
    <div className="section-stack" aria-busy="true" aria-label="Loading document">
      <SkeletonHero />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

function useJobCelebration(status?: string) {
  const [celebrate, setCelebrate] = useState(false);
  const previous = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (status === "completed" && previous.current && previous.current !== "completed") {
      setCelebrate(true);
      const timer = window.setTimeout(() => setCelebrate(false), 1200);
      return () => window.clearTimeout(timer);
    }
    previous.current = status;
  }, [status]);

  return celebrate;
}

export function JobResultCard({
  job,
  kicker = "Latest job",
  title = "Result",
  description,
  actions,
  footer,
  children,
}: {
  job: Job;
  kicker?: string;
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const celebrate = useJobCelebration(job.status);
  const completed = job.status === "completed";
  const failed = job.status === "failed";

  return (
    <Card
      className={celebrate ? "job-celebrate" : ""}
      accent={completed}
      kicker={kicker}
      title={title}
      description={
        description ?? (
          completed ? (
            <span className="inline-flex items-center gap-2 text-forest">
              <CheckCircle2 size={14} strokeWidth={2} />
              Ready to open or download
            </span>
          ) : failed ? (
            job.error_message
          ) : undefined
        )
      }
      actions={actions ?? <StatusPill status={job.status} />}
      footer={footer}
    >
      {children}
    </Card>
  );
}

export function BusyOverlay({ label = "Working…" }: { label?: string }) {
  return (
    <p className="busy-pulse mt-3 text-sm font-medium text-ink/60" role="status">
      {label}
    </p>
  );
}
