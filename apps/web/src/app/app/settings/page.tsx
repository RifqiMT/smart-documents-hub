"use client";

import { FormEvent, useEffect, useState } from "react";
import { Settings } from "lucide-react";
import { Alert, Card, FeatureSection, PageHeader } from "@/components/ui";
import { useConfirm } from "@/components/ConfirmDialog";
import { api, type GroqSettings } from "@/lib/api";
import { modelLabel } from "@/lib/aiText";

export default function SettingsPage() {
  const confirm = useConfirm();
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
    const ok = await confirm({
      title: "Remove API key",
      confirmLabel: "Remove key",
      tone: "neutral",
      message: "Remove the saved Groq key from this workspace?",
      detail: "Briefs, Q&A, and practice questions will stop working until you add a key again.",
    });
    if (!ok) return;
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
      <PageHeader
        kicker="Workspace"
        title="Settings"
        description="Connect a language model so this workspace can brief, answer, and generate practice questions from your files."
        icon={Settings}
        highlights={["Groq API key", "Model selection", "Brief & Q&A", "Practice quiz"]}
      />

      <FeatureSection className="desk" delay={1}>
        <Card
          kicker="Language model"
          title="Groq"
          description={settings?.configured ? `Connected · ${settings.hint}` : "Not connected"}
          actions={
            <span className={`text-[11px] font-semibold uppercase tracking-widest ${settings?.configured ? "text-forest" : "text-ink/40"}`}>
              {settings?.configured ? "On" : "Off"}
            </span>
          }
          footer={
            <div className="flex flex-wrap gap-3">
              <button type="submit" form="groq-settings" disabled={busy} className="btn-stamp">
                {busy ? "Saving…" : settings?.configured && !apiKey.trim() ? "Save model" : "Save key"}
              </button>
              {settings?.configured ? (
                <button type="button" onClick={clearKey} disabled={busy} className="btn-ghost">
                  Remove key
                </button>
              ) : null}
            </div>
          }
        >
        <form id="groq-settings" onSubmit={save} className="space-y-5">
          <div>
            <label className="text-xs uppercase tracking-[0.2em] text-ink/50">API key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={settings?.configured ? "Paste a new key to replace the saved one" : "gsk_…"}
              className="field"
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
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg border px-3 py-2.5 transition duration-200 ${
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
          <Alert>{error}</Alert>
          {message ? <p className="text-sm text-forest">{message}</p> : null}
        </form>
        </Card>
        <aside className="file-rail">
          <Card kicker="How it is used" title="Grounded in the file">
            <p className="text-sm leading-relaxed text-ink/70">
              The key stays encrypted on this operator. Briefs, answers, and practice questions are written only from the file in view.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-ink/70">
              Faster models reply sooner. Larger models read denser files more carefully.
            </p>
          </Card>
        </aside>
      </FeatureSection>
    </div>
  );
}
