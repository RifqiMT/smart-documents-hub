"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api, setToken } from "@/lib/api";
import { CreditFooter } from "@/components/CreditFooter";
import { PasswordField } from "@/components/PasswordField";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const token = await api.register({ name, email, password });
      setToken(token.access_token);
      router.push("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-paper text-ink">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
        <p className="kicker">Smart Documents Hub</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">Create workspace</h1>
        <p className="mt-2 text-sm text-ink/70">One account for convert, merge, OCR, and questions on the same files.</p>
        <form onSubmit={onSubmit} className="card mt-8 space-y-4 p-6">
          <p className="card-kicker">New operator</p>
          <p className="text-lg font-bold tracking-tight">Workspace account</p>
          <label className="block text-sm">
            Name
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </label>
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
            <label className="text-sm" htmlFor="register-password">
              Password
            </label>
            <PasswordField
              id="register-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              autoComplete="new-password"
              required
            />
          </div>
          {error ? <p className="text-sm text-stamp">{error}</p> : null}
          <button disabled={busy} className="btn-ink w-full">
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
        <Link href="/login" className="mt-4 text-sm underline underline-offset-4">
          Already registered
        </Link>
      </div>
      <CreditFooter />
    </main>
  );
}
