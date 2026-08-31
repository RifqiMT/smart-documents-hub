"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  FileOutput,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageSquareText,
  ScanText,
  Settings,
  X,
} from "lucide-react";
import { api, clearToken, getToken, logout, PROFILE_UPDATED_EVENT, type User } from "@/lib/api";
import { ConfirmProvider, useConfirm } from "@/components/ConfirmDialog";
import { CreditFooter } from "@/components/CreditFooter";

const NAV = [
  {
    label: "Desk",
    items: [{ href: "/app", label: "Overview", icon: LayoutDashboard }],
  },
  {
    label: "Process",
    items: [
      { href: "/app/convert", label: "Convert", icon: FileOutput },
      { href: "/app/merge", label: "Merge", icon: Layers },
      { href: "/app/ocr", label: "OCR", icon: ScanText },
    ],
  },
  {
    label: "Read",
    items: [
      { href: "/app/ask", label: "Q&A", icon: MessageSquareText },
      { href: "/app/practice", label: "Practice", icon: GraduationCap },
    ],
  },
  {
    label: "Workspace",
    items: [
      { href: "/app/documents", label: "Library", icon: FolderOpen },
      { href: "/app/stats", label: "Statistics", icon: BarChart3 },
      { href: "/app/settings", label: "Settings", icon: Settings },
    ],
  },
];

const FLAT_NAV = NAV.flatMap((group) => group.items);

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConfirmProvider>
      <AppChrome>{children}</AppChrome>
    </ConfirmProvider>
  );
}

function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const confirm = useConfirm();
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    api
      .me()
      .then(setUser)
      .catch(() => {
        clearToken();
        router.replace("/login");
      });
  }, [router]);

  useEffect(() => {
    function onProfile(event: Event) {
      const next = (event as CustomEvent<User>).detail;
      if (next) setUser(next);
    }
    window.addEventListener(PROFILE_UPDATED_EVENT, onProfile);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, onProfile);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  async function signOut() {
    if (signingOut) return;
    const ok = await confirm({
      title: "Sign out",
      confirmLabel: "Sign out",
      cancelLabel: "Stay signed in",
      tone: "neutral",
      message: "Leave this workspace on this device?",
      detail: "The next person at this desk will need to sign in to open this library.",
    });
    if (!ok) return;
    setSigningOut(true);
    logout();
    router.replace("/login");
  }

  const current = useMemo(
    () =>
      [...FLAT_NAV].reverse().find((item) =>
        item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href)
      ) || FLAT_NAV[0],
    [pathname]
  );

  const name = user?.name || "Operator";
  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <div className="app-shell min-h-screen bg-paper text-ink lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      {open ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside
        data-open={open ? "true" : "false"}
        className={`app-rail fixed inset-y-0 left-0 z-50 flex w-[min(18rem,86vw)] flex-col bg-rail text-paper transition-transform duration-200 ease-out lg:static lg:w-auto lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex items-start justify-between px-4 py-5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Smart Documents Hub</p>
            <p className="mt-1.5 text-xl font-bold tracking-tight">Workspace</p>
          </div>
          <button type="button" className="p-1 text-white/70 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {NAV.map((group) => (
            <div key={group.label}>
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href || (item.href !== "/app" && pathname.startsWith(`${item.href}/`));
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition duration-200 ease-out ${
                        active ? "bg-paper text-ink shadow-soft" : "text-white/70 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <Icon size={16} strokeWidth={1.75} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="rail-profile">
          {user ? (
            <Link href="/app/settings" className="rail-profile-main group" aria-label="Open signed-in profile and settings">
              <span className="rail-profile-avatar">
                {initial}
                <span
                  className={`rail-profile-dot ${user.groq_configured ? "bg-forest" : "bg-rule"}`}
                  title={user.groq_configured ? "Language model connected" : "Language model not connected"}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-stamp">Signed in</span>
                <span className="mt-0.5 block truncate text-sm font-bold leading-tight tracking-tight">{name}</span>
                <span className="mt-0.5 block truncate text-[11px] leading-snug text-ink/50">{user.email}</span>
              </span>
              <ChevronRight
                size={16}
                className="shrink-0 text-ink/30 transition duration-200 group-hover:translate-x-0.5 group-hover:text-ink/60"
                aria-hidden
              />
            </Link>
          ) : (
            <div className="flex items-center gap-3 px-3 pb-2.5 pt-3.5" aria-hidden>
              <span className="skeleton h-11 w-11 rounded-full" />
              <span className="min-w-0 flex-1 space-y-1.5">
                <span className="skeleton block h-2 w-14 rounded" />
                <span className="skeleton block h-3.5 w-24 rounded" />
                <span className="skeleton block h-2.5 w-32 rounded" />
              </span>
            </div>
          )}
          <div className="border-t border-ink/10 bg-white/55 px-2.5 py-2.5">
            <button type="button" onClick={signOut} disabled={signingOut} className="rail-profile-signout">
              <LogOut size={15} strokeWidth={1.75} />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-ink/10 bg-paper/85 px-4 py-3 backdrop-blur-md sm:px-5 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-xl border border-ink/15 bg-white/70 p-2.5 transition hover:border-ink/30 hover:bg-white lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-base font-bold tracking-tight">{current.label}</p>
              <p className="hidden text-xs text-ink/45 sm:block">Smart Documents Hub · Workspace</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {user?.groq_configured ? (
              <span className="hidden rounded-full bg-forest/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-forest sm:inline">
                Model on
              </span>
            ) : (
              <Link href="/app/settings" className="hidden text-xs font-medium text-ink/50 hover:text-ink sm:inline">
                Connect model
              </Link>
            )}
            <HeaderProfile
              name={name}
              email={user?.email}
              initial={initial}
              groqConfigured={user?.groq_configured}
              loaded={Boolean(user)}
              signingOut={signingOut}
              onSignOut={signOut}
            />
          </div>
        </header>
        <main className="canvas flex-1">{children}</main>
        <CreditFooter />
      </div>
    </div>
  );
}

function HeaderProfile({
  name,
  email,
  initial,
  groqConfigured,
  loaded,
  signingOut,
  onSignOut,
}: {
  name: string;
  email?: string;
  initial: string;
  groqConfigured?: boolean;
  loaded: boolean;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="header-profile">
      <button
        type="button"
        className="header-profile-btn"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Signed-in profile"
        onClick={() => setOpen((value) => !value)}
      >
        {loaded ? (
          <span className="header-profile-avatar">{initial}</span>
        ) : (
          <span className="skeleton h-8 w-8 rounded-full" />
        )}
        <span className="hidden min-w-0 sm:block">
          <span className="block truncate text-left text-sm font-semibold leading-tight tracking-tight">{name}</span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-ink/40 transition duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div className="profile-menu" role="dialog" aria-label="Signed-in profile">
          <div className="bg-gradient-to-b from-paper to-white px-4 pb-3.5 pt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stamp">Signed in</p>
            <div className="mt-2.5 flex items-center gap-3">
              <span className="header-profile-avatar h-12 w-12 text-base">{initial}</span>
              <div className="min-w-0">
                <p className="truncate text-[15px] font-bold tracking-tight">{name}</p>
                <p className="mt-0.5 truncate text-xs text-ink/55">{email || "This workspace session"}</p>
                <p className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${groqConfigured ? "bg-forest/10 text-forest" : "bg-ink/5 text-ink/40"}`}>
                  {groqConfigured ? "Model on" : "Model off"}
                </p>
              </div>
            </div>
          </div>
          <div className="space-y-0.5 border-t border-ink/10 bg-white p-1.5">
            <Link
              href="/app/settings"
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-semibold text-ink transition duration-200 hover:bg-paper"
              onClick={() => setOpen(false)}
            >
              <Settings size={16} strokeWidth={1.75} />
              Profile & settings
              <ChevronRight size={14} className="ml-auto text-ink/30" aria-hidden />
            </Link>
            <button
              type="button"
              className="profile-menu-signout"
              disabled={signingOut}
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
            >
              <LogOut size={16} strokeWidth={1.75} />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
