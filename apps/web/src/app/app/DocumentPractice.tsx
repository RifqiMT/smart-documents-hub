"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { FormattedText, modelLabel } from "@/lib/aiText";
import { api, type DocumentQuiz, type GroqSettings, type QuizQuestion } from "@/lib/api";
import { pct } from "@/lib/format";
import { Card } from "@/components/ui";
import { useConfirm } from "@/components/ConfirmDialog";

const COUNTS = [6, 8, 12];

export function DocumentPractice({
  documentId,
  filename,
  embedded = false,
}: {
  documentId: string;
  filename?: string;
  embedded?: boolean;
}) {
  const confirm = useConfirm();
  const [settings, setSettings] = useState<GroqSettings | null>(null);
  const [quiz, setQuiz] = useState<DocumentQuiz | null>(null);
  const [count, setCount] = useState(8);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"load" | "generate" | "answer" | "reset" | "">("load");
  const [error, setError] = useState("");
  const [sessionDone, setSessionDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setQuiz(null);
    setDraft("");
    setIndex(0);
    setError("");
    setSessionDone(false);
    setBusy("load");
    Promise.all([api.groqSettings(), api.documentQuiz(documentId).catch(() => null)])
      .then(([nextSettings, nextQuiz]) => {
        if (cancelled) return;
        setSettings(nextSettings);
        setQuiz(nextQuiz);
        setIndex(firstOpenIndex(nextQuiz));
        setSessionDone(Boolean(nextQuiz?.mastery.complete));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load practice for this file");
      })
      .finally(() => {
        if (!cancelled) setBusy("");
      });
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const ready = Boolean(settings?.configured);
  const questions = quiz?.questions || [];
  const current = questions[index] || null;
  const complete = Boolean(quiz?.mastery.complete && sessionDone);
  const model = modelLabel(settings?.model || quiz?.model || "", settings?.choices);

  async function generate(focus?: string[]) {
    if (quiz && !focus?.length) {
      const ok = await confirm({
        title: "Write new questions",
        confirmLabel: "Generate new set",
        tone: "neutral",
        message: "Replace the current practice set with a fresh batch of questions?",
        detail: "Your answers and topic scores for this set will be cleared.",
      });
      if (!ok) return;
    }
    setBusy("generate");
    setError("");
    try {
      const next = await api.createDocumentQuiz(documentId, {
        count,
        focus_topics: focus && focus.length ? focus : undefined,
      });
      setQuiz(next);
      setIndex(0);
      setDraft("");
      setSessionDone(false);
    } finally {
      setBusy("");
    }
  }

  async function submit(answer: string) {
    const text = answer.trim();
    if (!current || !text || busy) return;
    setBusy("answer");
    setError("");
    try {
      const next = await api.answerDocumentQuiz(documentId, current.id, text);
      setQuiz(next);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check that answer");
    } finally {
      setBusy("");
    }
  }

  async function reset() {
    const ok = await confirm({
      title: "Restart practice set",
      confirmLabel: "Restart set",
      tone: "neutral",
      message: "Clear your answers and start this practice set again?",
      detail: "Your latest scores for this set will reset. The questions stay the same until you generate a new set.",
    });
    if (!ok) return;
    setBusy("reset");
    setError("");
    try {
      const next = await api.resetDocumentQuiz(documentId);
      setQuiz(next);
      setIndex(0);
      setDraft("");
      setSessionDone(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restart this set");
    } finally {
      setBusy("");
    }
  }

  function goNext() {
    if (!quiz) return;
    if (quiz.mastery.complete) {
      setSessionDone(true);
      return;
    }
    const nextUnanswered = quiz.questions.findIndex((item, i) => i > index && !item.revealed);
    if (nextUnanswered >= 0) {
      setIndex(nextUnanswered);
      setDraft("");
      return;
    }
    const firstUnanswered = quiz.questions.findIndex((item) => !item.revealed);
    setIndex(firstUnanswered >= 0 ? firstUnanswered : Math.min(index + 1, quiz.questions.length - 1));
    setDraft("");
  }

  return (
    <section className={embedded ? "mt-8" : "mt-0"}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-stamp">Practice</p>
          <h2 className={embedded ? "text-2xl font-bold tracking-tight" : "mt-1 text-2xl font-bold tracking-tight"}>Master this file</h2>
          {filename ? <p className="mt-1 max-w-xl truncate text-sm text-ink/55">{filename}</p> : null}
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/70">
            Generate questions from the imported material, then answer them until the topics stick.
            Answers stay inside this file.
          </p>
        </div>
        {settings ? (
          <p className="text-xs uppercase tracking-widest text-ink/45">
            {ready ? `Connected · ${model}` : "Not connected"}
          </p>
        ) : null}
      </div>

      {!ready && settings && !embedded ? (
        <Card className="mt-5" accent kicker="Language model" title="Connect a language model">
          <p className="max-w-xl text-sm leading-relaxed text-ink/70">
            Add a Groq API key in Settings. This workspace can then write practice questions from the
            file so you can master its topics.
          </p>
          <Link href="/app/settings" className="btn-ink mt-4">
            Open Settings
          </Link>
        </Card>
      ) : null}

      {error ? <p className="mt-4 text-sm text-stamp">{error}</p> : null}

      <div className="card mt-5 overflow-hidden">
        <header className="card-head flex-col items-stretch gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <p className="card-kicker">Practice set</p>
            <p className="card-desc">
              {quiz
                ? `${quiz.mastery.answered} of ${quiz.mastery.total} answered · ${quiz.mastery.correct_last} correct on the latest try`
                : "No questions yet. Generate a set from this file."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {COUNTS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setCount(value)}
                disabled={busy !== ""}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold uppercase tracking-widest ${
                  count === value ? "bg-ink text-paper" : "border border-ink/15 text-ink/70"
                }`}
              >
                {value}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void generate()}
              disabled={busy !== "" || !ready}
              className="btn-ink px-3 py-1.5"
            >
              {busy === "generate" ? "Writing questions…" : quiz ? "New questions" : "Generate questions"}
            </button>
          </div>
        </header>

        {quiz?.topics.length ? (
          <div className="flex flex-wrap gap-2 border-b border-rule px-5 py-3">
            {quiz.topics.map((topic) => {
              const row = quiz.mastery.by_topic.find((item) => item.topic === topic);
              return (
                <span key={topic} className="rounded-lg border border-ink/10 bg-paper px-2.5 py-1 text-xs text-ink/70">
                  {topic}
                  {row && row.attempts > 0 ? ` · ${pct(row.score)}` : ""}
                </span>
              );
            })}
          </div>
        ) : null}

        <div className="card-body">
          {busy === "load" || busy === "generate" ? (
            <p className="text-sm text-ink/55">
              {busy === "generate"
                ? "Reading the file and writing questions on its topics…"
                : "Loading practice…"}
            </p>
          ) : !quiz ? (
            <div className="text-sm leading-relaxed text-ink/55">
              <p>No practice set yet.</p>
              <p className="mt-2">
                Generate questions to drill the people, dates, rules, and ideas this file actually
                contains.
              </p>
            </div>
          ) : complete ? (
            <MasterySummary
              quiz={quiz}
              busy={busy}
              ready={ready}
              onReset={() => void reset()}
              onRetryWeak={() => void generate(quiz.mastery.weak_topics)}
              onFresh={() => void generate()}
            />
          ) : current ? (
            <QuestionCard
              question={current}
              index={index}
              total={questions.length}
              draft={draft}
              busy={busy}
              ready={ready}
              onDraft={setDraft}
              onChoose={(value) => void submit(value)}
              onSubmit={() => void submit(current.kind === "short_answer" ? draft : current.last_answer || draft)}
              onNext={goNext}
              onJump={setIndex}
              questions={questions}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}

function QuestionCard({
  question,
  index,
  total,
  draft,
  busy,
  ready,
  onDraft,
  onChoose,
  onSubmit,
  onNext,
  onJump,
  questions,
}: {
  question: QuizQuestion;
  index: number;
  total: number;
  draft: string;
  busy: string;
  ready: boolean;
  onDraft: (value: string) => void;
  onChoose: (value: string) => void;
  onSubmit: () => void;
  onNext: () => void;
  onJump: (value: number) => void;
  questions: QuizQuestion[];
}) {
  const waiting = busy !== "";
  const revealed = question.revealed;

  function onForm(event: FormEvent) {
    event.preventDefault();
    if (revealed) onNext();
    else onSubmit();
  }

  return (
    <div>
      <ProgressDots questions={questions} current={index} onJump={onJump} />
      <p className="mt-4 text-[11px] uppercase tracking-[0.18em] text-ink/45">
        Question {index + 1} of {total}
        {question.topic ? ` · ${question.topic}` : ""}
      </p>
      <p className="mt-2 text-2xl font-bold leading-snug tracking-tight">{question.prompt}</p>

      {question.kind === "multiple_choice" ? (
        <div className="mt-5 grid gap-2">
          {question.choices.map((choice) => {
            const selected = revealed
              ? question.last_answer === choice
              : draft === choice;
            const isCorrect = revealed && question.answer === choice;
            const isWrongPick = revealed && selected && !isCorrect;
            return (
              <button
                key={choice}
                type="button"
                disabled={waiting || revealed || !ready}
                onClick={() => {
                  onDraft(choice);
                  onChoose(choice);
                }}
                className={`rounded-lg border px-4 py-3 text-left text-sm leading-relaxed transition duration-200 ${
                  isCorrect
                    ? "border-forest bg-forest/10"
                    : isWrongPick
                      ? "border-stamp bg-stamp/10"
                      : selected
                        ? "border-ink bg-paper"
                        : "border-ink/15 bg-paper hover:border-ink"
                } disabled:opacity-80`}
              >
                {choice}
              </button>
            );
          })}
        </div>
      ) : (
        <form onSubmit={onForm} className="mt-5">
          <label className="sr-only" htmlFor={`practice-${question.id}`}>
            Your answer
          </label>
          <input
            id={`practice-${question.id}`}
            value={revealed ? question.last_answer || "" : draft}
            onChange={(event) => onDraft(event.target.value)}
            disabled={!ready || waiting || revealed}
            placeholder="Write a short answer from the file…"
            className="field"
          />
          {!revealed ? (
            <button
              type="submit"
              disabled={!ready || waiting || !draft.trim()}
              className="btn-stamp mt-3"
            >
              {busy === "answer" ? "Checking…" : "Check answer"}
            </button>
          ) : null}
        </form>
      )}

      {revealed ? (
        <div className="mt-5 rounded-xl border border-ink/10 bg-paper/80 px-4 py-4">
          <p
            className={`text-[11px] uppercase tracking-[0.18em] ${
              question.last_correct ? "text-forest" : "text-stamp"
            }`}
          >
            {question.last_correct ? "Correct" : "Not yet"}
          </p>
          {!question.last_correct && question.answer ? (
            <p className="mt-2 text-sm">
              The file supports: <span className="font-medium">{question.answer}</span>
            </p>
          ) : null}
          {question.explanation ? (
            <div className="mt-2">
              <FormattedText text={question.explanation} compact />
            </div>
          ) : null}
          <button
            type="button"
            onClick={onNext}
            className="btn-ink mt-4"
          >
            Continue
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MasterySummary({
  quiz,
  busy,
  ready,
  onReset,
  onRetryWeak,
  onFresh,
}: {
  quiz: DocumentQuiz;
  busy: string;
  ready: boolean;
  onReset: () => void;
  onRetryWeak: () => void;
  onFresh: () => void;
}) {
  const waiting = busy !== "";
  return (
    <div>
      <p className="text-2xl font-bold tracking-tight">Set complete</p>
      <p className="mt-2 text-sm leading-relaxed text-ink/70">
        {quiz.mastery.correct_last} of {quiz.mastery.total} correct on the latest try
        {quiz.mastery.overall ? ` · ${pct(quiz.mastery.overall)}` : ""}. Topics at 80% or above are
        marked mastered.
      </p>
      <ul className="mt-5 space-y-3">
        {quiz.mastery.by_topic.map((topic) => (
          <li key={topic.topic}>
            <div className="flex items-center justify-between text-sm">
              <span>{topic.topic}</span>
              <span className={topic.mastered ? "text-forest" : "text-ink/55"}>
                {topic.mastered ? "Mastered" : pct(topic.score)}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-rule">
              <div
                className={`h-1.5 rounded-full ${topic.mastered ? "bg-forest" : "bg-ink"}`}
                style={{ width: `${Math.round(topic.score * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onReset}
          disabled={waiting || !ready}
          className="btn-ghost"
        >
          {busy === "reset" ? "Restarting…" : "Practice again"}
        </button>
        {quiz.mastery.weak_topics.length ? (
          <button
            type="button"
            onClick={onRetryWeak}
            disabled={waiting || !ready}
            className="btn-ink"
          >
            Drill weak topics
          </button>
        ) : (
          <button
            type="button"
            onClick={onFresh}
            disabled={waiting || !ready}
            className="btn-ink"
          >
            New questions
          </button>
        )}
      </div>
    </div>
  );
}

function ProgressDots({
  questions,
  current,
  onJump,
}: {
  questions: QuizQuestion[];
  current: number;
  onJump: (value: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {questions.map((item, index) => {
        const tone = item.revealed
          ? item.last_correct
            ? "bg-forest"
            : "bg-stamp"
          : index === current
            ? "bg-ink"
            : "bg-ink/20";
        return (
          <button
            key={item.id}
            type="button"
            aria-label={`Question ${index + 1}`}
            onClick={() => onJump(index)}
            className={`h-2 w-6 rounded-full ${tone}`}
          />
        );
      })}
    </div>
  );
}

function firstOpenIndex(quiz: DocumentQuiz | null) {
  if (!quiz?.questions.length) return 0;
  if (quiz.mastery.complete) return 0;
  const open = quiz.questions.findIndex((item) => !item.revealed);
  return open >= 0 ? open : 0;
}
