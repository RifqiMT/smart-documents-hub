"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { FormattedText, QUESTION_STARTERS, modelLabel } from "@/lib/aiText";
import { api, type ChatMessage, type DocumentSummary, type GroqSettings } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Card } from "@/components/ui";

export function DocumentAi({
  documentId,
  filename,
}: {
  documentId: string;
  filename?: string;
}) {
  const [settings, setSettings] = useState<GroqSettings | null>(null);
  const [summary, setSummary] = useState<DocumentSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState<"summary" | "ask" | "">("");
  const [error, setError] = useState("");
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setSummary(null);
    setMessages([]);
    setQuestion("");
    setPending("");
    setError("");
    Promise.all([
      api.groqSettings(),
      api.documentSummary(documentId).catch(() => null),
      api.documentChat(documentId).catch(() => []),
    ])
      .then(([nextSettings, nextSummary, nextMessages]) => {
        if (cancelled) return;
        setSettings(nextSettings);
        setSummary(nextSummary);
        setMessages(nextMessages);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load questions for this file");
      });
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  useEffect(() => {
    const node = threadRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, pending, busy]);

  const ready = Boolean(settings?.configured);
  const model = modelLabel(settings?.model || summary?.model || "", settings?.choices);

  async function summarize() {
    setBusy("summary");
    setError("");
    try {
      setSummary(await api.createDocumentSummary(documentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not write a brief of this file");
    } finally {
      setBusy("");
    }
  }

  async function ask(text: string) {
    const nextQuestion = text.trim();
    if (!nextQuestion || busy) return;
    setBusy("ask");
    setError("");
    setPending(nextQuestion);
    setQuestion("");
    try {
      const result = await api.askDocument(documentId, nextQuestion);
      setMessages(result.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not answer from this file");
      setQuestion(nextQuestion);
    } finally {
      setPending("");
      setBusy("");
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(question);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void ask(question);
    }
  }

  return (
    <section className="mt-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-stamp">Reading this file</p>
          <h2 className="text-2xl font-bold tracking-tight">Brief and questions</h2>
          {filename ? <p className="mt-1 max-w-xl truncate text-sm text-ink/55">{filename}</p> : null}
        </div>
        {settings ? (
          <p className="text-xs uppercase tracking-widest text-ink/45">
            {ready ? `Connected · ${model}` : "Not connected"}
          </p>
        ) : null}
      </div>

      {!ready && settings ? (
        <Card className="mt-5" accent kicker="Language model" title="Connect a language model">
          <p className="max-w-xl text-sm leading-relaxed text-ink/70">
            Add a Groq API key in Settings. This workspace can then write a brief of the file and
            answer questions from its contents.
          </p>
          <Link href="/app/settings" className="btn-ink mt-4">
            Open Settings
          </Link>
        </Card>
      ) : null}

      {error ? <p className="mt-4 text-sm text-stamp">{error}</p> : null}

      <div className="mt-5 grid gap-5 xl:grid-cols-2 xl:items-stretch">
        <article className="card flex min-h-[320px] flex-col overflow-hidden xl:min-h-[min(70vh,36rem)]">
          <header className="card-head">
            <div className="min-w-0">
              <p className="card-kicker">File brief</p>
              <p className="card-desc">A short reading of what this file contains.</p>
            </div>
            <button
              onClick={summarize}
              disabled={busy !== "" || !ready}
              className="btn-ink shrink-0 px-3 py-1.5"
            >
              {busy === "summary" ? "Reading…" : summary ? "Rewrite brief" : "Write a brief"}
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-auto px-5 py-5">
            {busy === "summary" ? (
              <p className="text-sm text-ink/55">Reading the file and gathering the main points…</p>
            ) : summary ? (
              <>
                <FormattedText text={summary.summary} />
                <p className="mt-5 text-xs text-ink/40">
                  {summary.updated_at ? `Written ${formatDate(summary.updated_at)}` : "Saved brief"}
                  {summary.model ? ` · ${modelLabel(summary.model, settings?.choices)}` : ""}
                </p>
              </>
            ) : (
              <div className="text-sm leading-relaxed text-ink/55">
                <p>No brief yet.</p>
                <p className="mt-2">
                  Write one to see the purpose of the file, then the people, dates, amounts, and
                  obligations it names.
                </p>
              </div>
            )}
          </div>
        </article>

        <article className="card flex min-h-[320px] flex-col overflow-hidden xl:min-h-[min(70vh,36rem)]">
          <header className="card-head">
            <div>
              <p className="card-kicker">Ask the file</p>
              <p className="card-desc">Answers come only from this document’s text.</p>
            </div>
          </header>
          <div ref={threadRef} className="min-h-0 flex-1 space-y-3 overflow-auto px-5 py-4">
            {messages.length === 0 && !pending ? (
              <div>
                <p className="text-sm leading-relaxed text-ink/55">
                  Try a starting question, or write your own below.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {QUESTION_STARTERS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      disabled={!ready || busy !== ""}
                      onClick={() => void ask(item)}
                      className="rounded-lg border border-ink/15 bg-paper px-3 py-2 text-left text-sm text-ink/80 transition duration-200 hover:border-ink disabled:opacity-50"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((message) => (
                  <ChatTurn key={message.id} role={message.role} content={message.content} />
                ))}
                {pending ? (
                  <>
                    <ChatTurn role="user" content={pending} />
                    <p className="text-sm text-ink/45">Looking in the file…</p>
                  </>
                ) : null}
              </>
            )}
          </div>
          <form onSubmit={onSubmit} className="card-foot shrink-0">
            <label className="sr-only" htmlFor={`ask-${documentId}`}>
              Question about this file
            </label>
            <textarea
              id={`ask-${documentId}`}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={onKeyDown}
              rows={3}
              placeholder="Ask about a person, date, amount, or what this file requires…"
              className="field"
              disabled={!ready}
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-ink/40">Enter to send · Shift+Enter for a new line</p>
              <button
                type="submit"
                disabled={busy !== "" || !ready || !question.trim()}
                className="btn-stamp px-4 py-2"
              >
                {busy === "ask" ? "Looking…" : "Ask"}
              </button>
            </div>
          </form>
        </article>
      </div>
    </section>
  );
}

function ChatTurn({ role, content }: { role: string; content: string }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 ${
          isUser ? "bg-ink text-paper" : "border border-ink/10 bg-paper/80 text-ink"
        }`}
      >
        <p className={`text-[10px] uppercase tracking-[0.16em] ${isUser ? "text-paper/60" : "text-ink/45"}`}>
          {isUser ? "Your question" : "From the file"}
        </p>
        {isUser ? (
          <p className="mt-1 text-sm leading-relaxed">{content}</p>
        ) : (
          <div className="mt-1">
            <FormattedText text={content} compact />
          </div>
        )}
      </div>
    </div>
  );
}
