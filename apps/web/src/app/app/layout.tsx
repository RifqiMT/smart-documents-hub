"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, clearToken, getToken, type User } from "@/lib/api";

const NAV = [
  { href: "/app", label: "Overview" },
  { href: "/app/convert", label: "Convert" },
  { href: "/app/merge", label: "Merge" },
  { href: "/app/ocr", label: "OCR" },
  { href: "/app/ask", label: "Q&A" },
  { href: "/app/practice", label: "Practice" },
  { href: "/app/documents", label: "Library" },
  { href: "/app/stats", label: "Statistics" },
  { href: "/app/settings", label: "Settings" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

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

  function logout() {
    clearToken();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-paper text-ink md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-ink/10 bg-[#221e1a] text-paper md:min-h-screen md:border-b-0 md:border-r md:border-white/10">
        <div className="px-5 py-6">
          <p className="text-[10px] uppercase tracking-[0.28em] text-white/50">Smart Documents Hub</p>
          <p className="mt-2 font-serif text-2xl">Workspace</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
          {NAV.map((item) => {
      const active = pathname === item.href || (item.href !== "/app" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap px-3 py-2 text-sm ${
                  active ? "bg-paper text-ink" : "text-white/75 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden px-5 py-6 text-sm text-white/60 md:block">
          <p>{user?.name}</p>
          <p className="truncate text-xs">{user?.email}</p>
          <button onClick={logout} className="mt-4 text-xs uppercase tracking-widest text-white/80">
            Sign out
          </button>
        </div>
      </aside>
      <div className="min-h-screen">
        <header className="flex items-center justify-between border-b border-ink/10 px-6 py-4 md:px-10">
          <p className="text-sm text-ink/60">Document processing console</p>
          <button onClick={logout} className="text-sm underline md:hidden">
            Sign out
          </button>
        </header>
        <div className="px-6 py-8 md:px-10">{children}</div>
      </div>
    </div>
  );
}
