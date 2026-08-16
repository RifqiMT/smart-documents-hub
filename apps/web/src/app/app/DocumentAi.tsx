"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { FormattedText, QUESTION_STARTERS, modelLabel } from "@/lib/aiText";
import { api, type ChatMessage, type DocumentSummary, type GroqSettings } from "@/lib/api";
import { formatDate } from "@/lib/format";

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
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-stamp">Reading this file</p>
          <h2 className="font-serif text-3xl">Brief and questions</h2>
          {filename ? <p className="mt-1 max-w-xl truncate text-sm text-ink/55">{filename}</p> : null}
        </div>
        {settings ? (
          <p className="text-xs uppercase tracking-widest text-ink/45">
            {ready ? `Connected · ${model}` : "Not connected"}
          </p>
        ) : null}
      </div>

      {!ready && settings ? (
        <div className="mt-5 border border-ink/10 bg-white p-5">
          <p className="font-serif text-xl">Connect a language model</p>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/70">
            Add a Groq API key in Settings. This workspace can then write a brief of the file and
            answer questions from its contents.
          </p>
          <Link href="/app/settings" className="mt-4 inline-block bg-ink px-4 py-2 text-sm text-paper">
            Open Settings
          </Link>
        </div>
      ) : null}

      {error ? <p className="mt-4 text-sm text-stamp">{error}</p> : null}

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <article className="flex flex-col border border-ink/10 bg-white">
          <header className="flex items-start justify-between gap-3 border-b border-rule px-5 py-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-ink/45">File brief</p>
              <p className="mt-1 text-sm text-ink/60">A short reading of what this file contains.</p>
            </div>
            <button
              onClick={summarize}
              disabled={busy !== "" || !ready}
              className="shrink-0 bg-ink px-3 py-1.5 text-sm text-paper disabled:opacity-50"
            >
              {busy === "summary" ? "Reading…" : summary ? "Rewrite brief" : "Write a brief"}
            </button>
          </header>
          <div className="min-h-[220px] flex-1 px-5 py-5">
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

        <article className="flex min-h-[420px] flex-col border border-ink/10 bg-white">
          <header className="border-b border-rule px-5 py-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-ink/45">Ask the file</p>
            <p className="mt-1 text-sm text-ink/60">Answers come only from this document’s text.</p>
          </header>
          <div ref={threadRef} className="min-h-[220px] flex-1 space-y-3 overflow-auto px-5 py-4">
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
                      className="border border-ink/15 bg-paper px-3 py-2 text-left text-sm text-ink/80 hover:border-ink disabled:opacity-50"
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
          <form onSubmit={onSubmit} className="border-t border-rule px-5 py-4">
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
              className="w-full resize-none border border-ink/20 bg-paper px-3 py-2 text-sm leading-relaxed"
              disabled={!ready}
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-ink/40">Enter to send · Shift+Enter for a new line</p>
              <button
                type="submit"
                disabled={busy !== "" || !ready || !question.trim()}
                className="bg-stamp px-4 py-2 text-sm text-paper disabled:opacity-50"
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
        className={`max-w-[92%] px-3.5 py-2.5 ${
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
