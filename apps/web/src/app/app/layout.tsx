"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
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
import { api, clearToken, getToken, type User } from "@/lib/api";
import { ConfirmProvider } from "@/components/ConfirmDialog";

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
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);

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
    setOpen(false);
  }, [pathname]);

  function logout() {
    clearToken();
    router.replace("/login");
  }

  const current = useMemo(
    () =>
      [...FLAT_NAV].reverse().find((item) =>
        item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href)
      ) || FLAT_NAV[0],
    [pathname]
  );

  const initial = (user?.name || "O").trim().charAt(0).toUpperCase();

  return (
    <ConfirmProvider>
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
        <div className="border-t border-white/10 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper text-sm font-bold text-ink">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm text-paper">{user?.name || "Operator"}</p>
              <p className="truncate text-xs text-white/45">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="mt-3 inline-flex items-center gap-2 text-xs uppercase tracking-widest text-white/70 hover:text-white"
          >
            <LogOut size={13} />
            Sign out
          </button>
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
          <div className="flex min-w-0 items-center gap-3">
            {user?.groq_configured ? (
              <span className="hidden rounded-full bg-forest/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-forest sm:inline">
                Model on
              </span>
            ) : (
              <Link href="/app/settings" className="hidden text-xs font-medium text-ink/50 hover:text-ink sm:inline">
                Connect model
              </Link>
            )}
            <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-bold text-paper md:inline-flex">
              {initial}
            </span>
            <button onClick={logout} className="text-sm text-ink/70 underline-offset-4 hover:underline lg:hidden">
              Sign out
            </button>
          </div>
        </header>
        <main className="canvas flex-1">{children}</main>
      </div>
    </div>
    </ConfirmProvider>
  );
}
