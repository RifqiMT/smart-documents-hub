"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, LogOut, Mail, Settings, Sparkles, UserRound } from "lucide-react";
import { Alert, PageHeader, Skeleton } from "@/components/ui";
import { PasswordField } from "@/components/PasswordField";
import { useConfirm } from "@/components/ConfirmDialog";
import { api, emitProfileUpdated, logout, type GroqSettings, type User } from "@/lib/api";
import { modelLabel } from "@/lib/aiText";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "password", label: "Password", icon: KeyRound },
  { id: "model", label: "Language model", icon: Sparkles },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

function passwordStrength(value: string) {
  if (!value) return 0;
  if (value.length < 8) return 1;
  if (value.length < 12) return 2;
  return 3;
}

function passwordStrengthLabel(score: number) {
  if (score <= 0) return "Enter at least eight characters.";
  if (score === 1) return "Too short — add more characters.";
  if (score === 2) return "Usable. A longer password is stronger.";
  return "Strong enough for this desk.";
}

export default function SettingsPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<GroqSettings | null>(null);
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [nameBusy, setNameBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nameMessage, setNameMessage] = useState("");
  const [nameError, setNameError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [section, setSection] = useState<SectionId>("profile");

  useEffect(() => {
    api
      .me()
      .then((value) => {
        setUser(value);
        setName(value.name);
      })
      .catch(() => {});
    api
      .groqSettings()
      .then((value) => {
        setSettings(value);
        setModel(value.model);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load settings"));
  }, []);

  useEffect(() => {
    const raw = window.location.hash.replace(/^#/, "");
    if (SECTIONS.some((item) => item.id === raw)) setSection(raw as SectionId);
  }, []);

  function showSection(id: SectionId) {
    setSection(id);
    window.history.replaceState(null, "", `#${id}`);
  }

  async function signOut() {
    const ok = await confirm({
      title: "Sign out",
      confirmLabel: "Sign out",
      cancelLabel: "Stay signed in",
      tone: "neutral",
      message: "Leave this workspace on this device?",
      detail: "The next person at this desk will need to sign in to open this library.",
    });
    if (!ok) return;
    logout();
    router.replace("/login");
  }

  async function saveName(event: FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    if (!nextName) {
      setNameError("Enter a display name.");
      return;
    }
    setNameBusy(true);
    setNameError("");
    setNameMessage("");
    try {
      const next = await api.updateProfile({ name: nextName });
      setUser(next);
      setName(next.name);
      emitProfileUpdated(next);
      setNameMessage("Display name updated.");
    } catch (err) {
      setNameError(err instanceof Error ? err.message : "Could not update the name");
    } finally {
      setNameBusy(false);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    setPasswordError("");
    setPasswordMessage("");
    try {
      await api.changePassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password updated. Use it the next time you sign in.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Could not update the password");
    } finally {
      setPasswordBusy(false);
    }
  }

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
      setUser((current) => (current ? { ...current, groq_configured: next.configured } : current));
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
      setUser((current) => (current ? { ...current, groq_configured: false } : current));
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
  const nameDirty = name.trim() !== (user?.name || "").trim();
  const passwordMatch = Boolean(newPassword && confirmPassword && newPassword === confirmPassword);
  const passwordMismatch = Boolean(confirmPassword && newPassword !== confirmPassword);
  const strength = passwordStrength(newPassword);
  const passwordReady = Boolean(currentPassword && newPassword.length >= 8 && passwordMatch);
  const groqReady = settings?.configured
    ? Boolean(apiKey.trim() || (model && model !== settings.model))
    : Boolean(apiKey.trim());
  const initial = (name.trim() || user?.name || "O").charAt(0).toUpperCase();
  const memberSince = useMemo(() => {
    if (!user?.created_at) return null;
    return new Date(user.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }, [user?.created_at]);
  const modelOn = Boolean(user?.groq_configured || settings?.configured);

  const hints: Record<SectionId, string> = {
    profile: nameDirty ? "Unsaved name" : "Name on this desk",
    password: "Sign-in secret",
    model: modelOn ? "Connected" : "Needs a key",
  };

  return (
    <div>
      <PageHeader
        kicker="Workspace"
        title="Settings"
        description="One desk for this operator: the name people see, the password that opens it, and the model that reads files."
        icon={Settings}
        steps={[
          "Confirm who is signed in on this device.",
          "Update the display name or set a new password.",
          "Connect Groq and pick how the model should reply.",
        ]}
        highlights={["Display name", "Password", "Groq API key", "Reply style"]}
      />

      <div className="settings-shell">
        <aside className="settings-toc">
          <div className="settings-who">
            {!user ? (
              <>
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="settings-who-copy space-y-2">
                  <Skeleton className="h-3 w-14" />
                  <Skeleton className="h-5 w-32" />
                </div>
              </>
            ) : (
              <>
                <span className="settings-who-avatar" aria-hidden>
                  {initial}
                  <span className={`rail-profile-dot ${modelOn ? "bg-forest" : "bg-ink/25"}`} />
                </span>
                <div className="settings-who-copy">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stamp">Signed in</p>
                  <p className="mt-1 truncate text-[15px] font-bold tracking-tight">{user.name}</p>
                  <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-ink/50">
                    <Mail size={12} className="shrink-0" aria-hidden />
                    <span className="truncate">{user.email}</span>
                  </p>
                </div>
              </>
            )}
          </div>

          <nav className="settings-nav" aria-label="Settings sections" role="tablist">
            {SECTIONS.map((item) => {
              const on = section === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`settings-tab-${item.id}`}
                  aria-selected={on}
                  aria-controls="settings-pane"
                  className={`settings-nav-btn ${on ? "settings-nav-btn-on" : ""}`}
                  onClick={() => showSection(item.id)}
                >
                  <span className="settings-nav-icon" aria-hidden>
                    <Icon size={16} strokeWidth={1.75} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="settings-nav-label">{item.label}</span>
                    <span className="settings-nav-hint">{hints[item.id]}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="settings-toc-foot">
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                modelOn ? "bg-forest/10 text-forest" : "bg-ink/5 text-ink/40"
              }`}
            >
              {modelOn ? "Model on" : "Model off"}
            </span>
            <button type="button" onClick={signOut} className="btn-ghost">
              <LogOut size={14} />
              Sign out
            </button>
          </div>
        </aside>

        <div className="settings-stage">
          {section === "profile" ? (
            <article key="profile" className="settings-pane" role="tabpanel" id="settings-pane" aria-labelledby="settings-tab-profile">
              <header className="settings-pane-head">
                <p className="settings-pane-kicker">Profile</p>
                <h2 className="settings-pane-title">Display name</h2>
                <p className="settings-pane-desc">
                  This name appears in the sidebar and header. Email stays the sign-in identifier
                  {memberSince ? ` · on this desk since ${memberSince}` : ""}.
                </p>
              </header>
              <form onSubmit={saveName}>
                <div className="settings-pane-body space-y-5">
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-ink/50" htmlFor="profile-display-name">
                      Display name
                    </label>
                    <input
                      id="profile-display-name"
                      className="field"
                      value={name}
                      onChange={(event) => {
                        setName(event.target.value);
                        setNameMessage("");
                      }}
                      maxLength={120}
                      autoComplete="name"
                      required
                    />
                    <p className="mt-2 flex items-center justify-between gap-3 text-xs text-ink/50">
                      <span className="tabular-nums">{name.length}/120</span>
                      <span className={nameDirty ? "font-semibold text-stamp" : "text-forest"}>
                        {nameDirty ? "Unsaved change" : "Matches the saved name"}
                      </span>
                    </p>
                  </div>
                  <Alert>{nameError}</Alert>
                  {nameMessage ? (
                    <p className="flex items-center gap-2 text-sm text-forest">
                      <CheckCircle2 size={15} strokeWidth={1.75} />
                      {nameMessage}
                    </p>
                  ) : null}
                </div>
                <div className="settings-pane-foot">
                  <button type="submit" disabled={nameBusy || !nameDirty} className="btn-ink">
                    <UserRound size={14} />
                    {nameBusy ? "Saving…" : "Save name"}
                  </button>
                </div>
              </form>
            </article>
          ) : null}

          {section === "password" ? (
            <article key="password" className="settings-pane" role="tabpanel" id="settings-pane" aria-labelledby="settings-tab-password">
              <header className="settings-pane-head">
                <p className="settings-pane-kicker">Sign-in</p>
                <h2 className="settings-pane-title">Password</h2>
                <p className="settings-pane-desc">
                  Set a new password of at least eight characters. Use Show to check what you typed — the stored password is hashed and cannot be loaded.
                </p>
              </header>
              <form onSubmit={savePassword}>
                <div className="settings-pane-body space-y-6">
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-ink/50" htmlFor="current-password">
                      Current password
                    </label>
                    <PasswordField
                      id="current-password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      autoComplete="current-password"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-ink/50" htmlFor="new-password">
                      New password
                    </label>
                    <PasswordField
                      id="new-password"
                      value={newPassword}
                      onChange={(event) => {
                        setNewPassword(event.target.value);
                        setPasswordError("");
                      }}
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                    <div
                      className="settings-meter"
                      role="meter"
                      aria-valuemin={0}
                      aria-valuemax={3}
                      aria-valuenow={strength}
                      aria-label="Password length"
                    >
                      {[1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className={`settings-meter-seg ${
                            strength >= step ? (strength === 1 ? "bg-stamp" : strength === 2 ? "bg-sepia" : "bg-forest") : ""
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1.5 text-xs text-ink/50">{passwordStrengthLabel(strength)}</p>
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-ink/50" htmlFor="confirm-password">
                      Confirm new password
                    </label>
                    <PasswordField
                      id="confirm-password"
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value);
                        setPasswordError("");
                      }}
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                    {passwordMatch ? (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-forest">
                        <CheckCircle2 size={13} />
                        Passwords match
                      </p>
                    ) : passwordMismatch ? (
                      <p className="mt-1.5 text-xs text-stamp">The new passwords do not match yet.</p>
                    ) : null}
                  </div>
                  <Alert>{passwordError}</Alert>
                  {passwordMessage ? (
                    <p className="flex items-center gap-2 text-sm text-forest">
                      <CheckCircle2 size={15} strokeWidth={1.75} />
                      {passwordMessage}
                    </p>
                  ) : null}
                </div>
                <div className="settings-pane-foot">
                  <button type="submit" disabled={passwordBusy || !passwordReady} className="btn-ink">
                    <KeyRound size={14} />
                    {passwordBusy ? "Updating…" : "Update password"}
                  </button>
                </div>
              </form>
            </article>
          ) : null}

          {section === "model" ? (
            <article key="model" className="settings-pane" role="tabpanel" id="settings-pane" aria-labelledby="settings-tab-model">
              <header className="settings-pane-head">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="settings-pane-kicker">Language model</p>
                    <h2 className="settings-pane-title">Groq</h2>
                    <p className="settings-pane-desc">
                      {settings?.configured
                        ? `Connected · ${settings.hint}. Briefs, answers, and practice stay grounded in the file in view.`
                        : "Not connected — briefs, Q&A, and practice stay off until a key is saved."}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                      settings?.configured ? "bg-forest/10 text-forest" : "bg-ink/5 text-ink/40"
                    }`}
                  >
                    {settings?.configured ? "On" : "Off"}
                  </span>
                </div>
              </header>
              <form onSubmit={save}>
                <div className="settings-pane-body space-y-6">
                  <div
                    className={`rounded-xl border px-4 py-4 text-sm ${
                      settings?.configured ? "border-forest/20 bg-forest/5 text-forest" : "border-ink/10 bg-paper text-ink/65"
                    }`}
                  >
                    {settings?.configured
                      ? "This workspace can brief, answer, and generate practice questions from a file."
                      : "Paste a Groq key to turn the reader on for this operator."}
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-ink/50" htmlFor="groq-api-key">
                      API key
                    </label>
                    <PasswordField
                      id="groq-api-key"
                      value={apiKey}
                      onChange={(event) => setApiKey(event.target.value)}
                      placeholder={settings?.configured ? "Paste a new key to replace the saved one" : "gsk_…"}
                      autoComplete="off"
                      revealLabel="Show"
                      hideLabel="Hide"
                    />
                    <p className="mt-2 text-xs leading-relaxed text-ink/50">
                      Create a key at console.groq.com, then paste it here. It is stored encrypted and is never shown in full again.
                    </p>
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-ink/50">Reply style</label>
                    <div className="mt-3 space-y-2.5">
                      {options.map((item) => {
                        const selected = model === item.id;
                        return (
                          <label key={item.id} className={`settings-model ${selected ? "settings-model-on" : ""}`}>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold tracking-tight">{item.label}</span>
                              {item.note ? <span className="mt-0.5 block text-xs text-ink/50">{item.note}</span> : null}
                            </span>
                            {selected ? (
                              <CheckCircle2 size={18} className="shrink-0 text-forest" aria-hidden />
                            ) : (
                              <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-ink/20" aria-hidden />
                            )}
                            <input
                              type="radio"
                              name="groq-model"
                              value={item.id}
                              checked={selected}
                              onChange={() => setModel(item.id)}
                              className="sr-only"
                            />
                          </label>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-xs text-ink/50">Faster models reply sooner. Larger models read denser files more carefully.</p>
                  </div>
                  <Alert>{error}</Alert>
                  {message ? (
                    <p className="flex items-center gap-2 text-sm text-forest">
                      <CheckCircle2 size={15} strokeWidth={1.75} />
                      {message}
                    </p>
                  ) : null}
                </div>
                <div className="settings-pane-foot">
                  <button type="submit" disabled={busy || !groqReady} className="btn-stamp">
                    {busy ? "Saving…" : settings?.configured && !apiKey.trim() ? "Save model" : "Save key"}
                  </button>
                  {settings?.configured ? (
                    <button type="button" onClick={clearKey} disabled={busy} className="btn-ghost">
                      Remove key
                    </button>
                  ) : null}
                </div>
              </form>
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
}
