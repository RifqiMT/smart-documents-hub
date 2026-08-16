"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api, setToken } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("demo@example.com");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const token = await api.login({ email, password });
      setToken(token.access_token);
      router.push("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
        <p className="text-xs uppercase tracking-[0.28em] text-stamp">Smart Documents Hub</p>
        <h1 className="mt-3 font-serif text-4xl">Sign in</h1>
        <p className="mt-2 text-sm text-ink/70">Demo account is prefilled. Change it after first login in production.</p>
        <form onSubmit={onSubmit} className="mt-8 space-y-4 border border-ink/15 bg-white p-6">
          <label className="block text-sm">
            Email
            <input
              className="mt-1 w-full border border-rule bg-paper/60 px-3 py-2 outline-none focus:border-ink"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
            />
          </label>
          <label className="block text-sm">
            Password
            <input
              className="mt-1 w-full border border-rule bg-paper/60 px-3 py-2 outline-none focus:border-ink"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              required
            />
          </label>
          {error ? <p className="text-sm text-stamp">{error}</p> : null}
          <button
            disabled={busy}
            className="w-full bg-ink px-4 py-2.5 text-sm font-medium text-paper disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Enter the hub"}
          </button>
        </form>
        <p className="mt-4 text-sm">
          No account?{" "}
          <Link href="/register" className="underline">
            Create one
          </Link>
        </p>
        <Link href="/" className="mt-8 text-sm text-ink/60">
          Back to overview
        </Link>
      </div>
    </main>
  );
}
