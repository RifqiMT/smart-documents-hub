"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, type GroqSettings } from "@/lib/api";
import { modelLabel } from "@/lib/aiText";

export default function SettingsPage() {
  const [settings, setSettings] = useState<GroqSettings | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .groqSettings()
      .then((value) => {
        setSettings(value);
        setModel(value.model);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load settings"));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = await api.saveGroqSettings({
        api_key: apiKey.trim() || undefined,
        model: model || undefined,
      });
      setSettings(next);
      setModel(next.model);
      setApiKey("");
      setMessage(apiKey.trim() ? "Key saved. You can now ask about files and generate practice questions." : "Model updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the key");
    } finally {
      setBusy(false);
    }
  }

  async function clearKey() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = await api.clearGroqSettings();
      setSettings(next);
      setMessage("The saved key has been removed from this workspace.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the key");
    } finally {
      setBusy(false);
    }
  }

  const options = settings?.choices?.length
    ? settings.choices
    : (settings?.models || []).map((id) => ({ id, label: modelLabel(id), note: "" }));

  return (
    <div>
      <h1 className="font-serif text-4xl">Settings</h1>
      <p className="mt-2 max-w-2xl text-ink/70">
        Connect a language model so this workspace can write a brief of an imported file, answer
        questions from its contents, and generate practice questions to master its topics.
      </p>

      <form onSubmit={save} className="mt-8 max-w-xl border border-ink/10 bg-white">
        <div className="flex items-start justify-between gap-3 border-b border-rule px-6 py-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-stamp">Language model</p>
            <p className="mt-1 font-serif text-2xl">Groq</p>
          </div>
          <p
            className={`mt-1 text-[11px] uppercase tracking-widest ${
              settings?.configured ? "text-forest" : "text-ink/40"
            }`}
          >
            {settings?.configured ? `Connected · ${settings.hint}` : "Not connected"}
          </p>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div>
            <label className="text-xs uppercase tracking-[0.2em] text-ink/50">API key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={settings?.configured ? "Paste a new key to replace the saved one" : "gsk_…"}
              className="mt-2 w-full border border-ink/20 bg-paper px-3 py-2 text-sm"
              autoComplete="off"
            />
            <p className="mt-2 text-xs leading-relaxed text-ink/50">
              Create a key at console.groq.com, then paste it here. It is stored encrypted and is
              never shown in full again.
            </p>
          </div>
          <div>
            <label className="text-xs uppercase tracking-[0.2em] text-ink/50">Reply style</label>
            <div className="mt-2 space-y-2">
              {options.map((item) => (
                <label
                  key={item.id}
                  className={`flex cursor-pointer items-start justify-between gap-3 border px-3 py-2.5 ${
                    model === item.id ? "border-ink bg-paper" : "border-ink/15 bg-white"
                  }`}
                >
                  <span>
                    <span className="block text-sm">{item.label}</span>
                    {item.note ? <span className="mt-0.5 block text-xs text-ink/50">{item.note}</span> : null}
                  </span>
                  <input
                    type="radio"
                    name="groq-model"
                    value={item.id}
                    checked={model === item.id}
                    onChange={() => setModel(item.id)}
                    className="mt-1"
                  />
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink/50">
              Faster models reply sooner. Larger models read denser files more carefully.
            </p>
          </div>
          {error ? <p className="text-sm text-stamp">{error}</p> : null}
          {message ? <p className="text-sm text-forest">{message}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className="bg-stamp px-4 py-2 text-sm text-paper disabled:opacity-50">
              {busy ? "Saving…" : settings?.configured && !apiKey.trim() ? "Save model" : "Save key"}
            </button>
            {settings?.configured ? (
              <button type="button" onClick={clearKey} disabled={busy} className="border border-ink px-4 py-2 text-sm">
                Remove key
              </button>
            ) : null}
          </div>
        </div>
      </form>
    </div>
  );
}
