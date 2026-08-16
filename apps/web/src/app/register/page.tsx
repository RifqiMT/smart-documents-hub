"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api, setToken } from "@/lib/api";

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
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
        <p className="text-xs uppercase tracking-[0.28em] text-stamp">Smart Documents Hub</p>
        <h1 className="mt-3 font-serif text-4xl">Create workspace</h1>
        <form onSubmit={onSubmit} className="mt-8 space-y-4 border border-ink/15 bg-white p-6">
          <label className="block text-sm">
            Name
            <input
              className="mt-1 w-full border border-rule bg-paper/60 px-3 py-2 outline-none focus:border-ink"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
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
              minLength={8}
              required
            />
          </label>
          {error ? <p className="text-sm text-stamp">{error}</p> : null}
          <button disabled={busy} className="w-full bg-ink px-4 py-2.5 text-sm font-medium text-paper">
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
        <Link href="/login" className="mt-4 text-sm underline">
          Already registered
        </Link>
      </div>
    </main>
  );
}
