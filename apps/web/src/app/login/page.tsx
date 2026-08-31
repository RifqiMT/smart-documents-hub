"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api, setToken } from "@/lib/api";
import { CreditFooter } from "@/components/CreditFooter";
import { PasswordField } from "@/components/PasswordField";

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
    <main className="flex min-h-screen flex-col bg-paper text-ink">
      <div className="flex flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_min(28rem,40vw)]">
      <section className="hidden flex-col justify-between px-10 py-10 lg:flex xl:px-16">
          <p className="text-xs uppercase tracking-[0.28em]">Smart Documents Hub</p>
          <div>
            <p className="kicker">Workspace access</p>
            <h1 className="mt-3 max-w-md text-5xl font-extrabold leading-[1.08] tracking-tight">
              Sign in and keep processing from the same desk.
            </h1>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink/65">
              Convert, merge, extract, and ask about files without leaving this workspace.
            </p>
          </div>
          <p className="text-xs text-ink/45">Demo account is prefilled for evaluation.</p>
        </section>
        <section className="flex flex-1 flex-col justify-center px-5 py-10 sm:px-8">
          <p className="kicker lg:hidden">Smart Documents Hub</p>
          <h2 className="mt-3 text-4xl font-bold tracking-tight">Sign in</h2>
          <p className="mt-2 text-sm text-ink/70">Demo account is prefilled. Change it after first login in production.</p>
          <form onSubmit={onSubmit} className="card mt-8 space-y-4 p-6">
            <p className="card-kicker">Credentials</p>
            <p className="text-lg font-bold tracking-tight">Sign in to the desk</p>
            <label className="block text-sm">
              Email
              <input
                className="field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                autoComplete="email"
                required
              />
            </label>
            <div>
              <label className="text-sm" htmlFor="login-password">
                Password
              </label>
              <PasswordField
                id="login-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {error ? <p className="text-sm text-stamp">{error}</p> : null}
            <button disabled={busy} className="btn-ink w-full">
              {busy ? "Signing in…" : "Enter the hub"}
            </button>
          </form>
          <p className="mt-4 text-sm">
            No account?{" "}
            <Link href="/register" className="underline underline-offset-4">
              Create one
            </Link>
          </p>
          <Link href="/" className="mt-8 text-sm text-ink/60 hover:text-ink">
            Back to overview
          </Link>
        </section>
      </div>
      <CreditFooter />
    </main>
  );
}
