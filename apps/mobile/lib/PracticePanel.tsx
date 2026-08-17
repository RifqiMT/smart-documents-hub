import { useEffect, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { api, type DocumentQuiz, type QuizQuestion } from "./api";

export function PracticePanel({
  documentId,
  ready,
}: {
  documentId: string;
  ready: boolean;
}) {
  const [quiz, setQuiz] = useState<DocumentQuiz | null>(null);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"load" | "generate" | "answer" | "reset" | "">("load");
  const [sessionDone, setSessionDone] = useState(false);

  useEffect(() => {
    if (!documentId) {
      setQuiz(null);
      return;
    }
    setBusy("load");
    setDraft("");
    setSessionDone(false);
    api
      .documentQuiz(documentId)
      .then((next) => {
        setQuiz(next);
        const open = next.questions.findIndex((item) => !item.revealed);
        setIndex(next.mastery.complete ? 0 : open >= 0 ? open : 0);
        setSessionDone(next.mastery.complete);
      })
      .catch(() => {
        setQuiz(null);
        setIndex(0);
      })
      .finally(() => setBusy(""));
  }, [documentId]);

  const current = quiz?.questions[index];

  async function generate(focus?: string[]) {
    if (!documentId) return;
    setBusy("generate");
    try {
      const next = await api.createDocumentQuiz(documentId, {
        count: 8,
        focus_topics: focus && focus.length ? focus : undefined,
      });
      setQuiz(next);
      setIndex(0);
      setDraft("");
      setSessionDone(false);
    } catch (err) {
      Alert.alert("Practice", err instanceof Error ? err.message : "Could not generate questions");
    } finally {
      setBusy("");
    }
  }

  async function submit(answer: string) {
    const text = answer.trim();
    if (!documentId || !current || !text || busy) return;
    setBusy("answer");
    try {
      const next = await api.answerDocumentQuiz(documentId, current.id, text);
      setQuiz(next);
      setDraft("");
    } catch (err) {
      Alert.alert("Practice", err instanceof Error ? err.message : "Could not check that answer");
    } finally {
      setBusy("");
    }
  }

  async function reset() {
    if (!documentId) return;
    setBusy("reset");
    try {
      const next = await api.resetDocumentQuiz(documentId);
      setQuiz(next);
      setIndex(0);
      setDraft("");
      setSessionDone(false);
    } catch (err) {
      Alert.alert("Practice", err instanceof Error ? err.message : "Could not restart this set");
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
    <View style={{ marginTop: 16, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8" }}>
      <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: "#D6CBB8" }}>
        <Text style={{ fontSize: 11, color: "#8A8175", letterSpacing: 1.5, textTransform: "uppercase" }}>
          Practice set
        </Text>
        <Text style={{ marginTop: 4, color: "#5C564E", lineHeight: 20 }}>
          {quiz
            ? `${quiz.mastery.answered} of ${quiz.mastery.total} answered · ${quiz.mastery.correct_last} correct on the latest try`
            : "Generate questions from this file, then answer them until the topics stick."}
        </Text>
      </View>
      <View style={{ padding: 14 }}>
        <Pressable
          onPress={() => void generate()}
          disabled={busy !== "" || !ready || !documentId}
          style={{ backgroundColor: "#221e1a", padding: 12, opacity: !ready || !documentId ? 0.5 : 1 }}
        >
          <Text style={{ color: "#EFE7D9", textAlign: "center" }}>
            {busy === "generate" ? "Writing questions…" : quiz ? "New questions" : "Generate questions"}
          </Text>
        </Pressable>

        {busy === "generate" || busy === "load" ? (
          <Text style={{ marginTop: 14, color: "#8A8175", lineHeight: 22 }}>
            {busy === "generate" ? "Reading the file and writing questions on its topics…" : "Loading practice…"}
          </Text>
        ) : !quiz ? (
          <Text style={{ marginTop: 14, color: "#8A8175", lineHeight: 22 }}>
            No practice set yet. Generate questions to drill the material in this file.
          </Text>
        ) : quiz.mastery.complete && sessionDone ? (
          <MasteryBlock
            quiz={quiz}
            busy={busy}
            ready={ready}
            onReset={() => void reset()}
            onRetryWeak={() => void generate(quiz.mastery.weak_topics)}
          />
        ) : current ? (
          <QuestionBlock
            question={current}
            index={index}
            total={quiz.questions.length}
            draft={draft}
            busy={busy}
            ready={ready}
            onDraft={setDraft}
            onChoose={(value) => void submit(value)}
            onSubmit={() => void submit(draft)}
            onNext={goNext}
          />
        ) : null}
      </View>
    </View>
  );
}

function QuestionBlock({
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
}) {
  const revealed = question.revealed;
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={{ fontSize: 11, color: "#8A8175", letterSpacing: 1.2, textTransform: "uppercase" }}>
        Question {index + 1} of {total}
        {question.topic ? ` · ${question.topic}` : ""}
      </Text>
      <Text style={{ marginTop: 8, fontFamily: "Georgia", fontSize: 20, lineHeight: 28 }}>{question.prompt}</Text>
      {question.kind === "multiple_choice" ? (
        <View style={{ marginTop: 14, gap: 8 }}>
          {question.choices.map((choice) => {
            const selected = revealed ? question.last_answer === choice : draft === choice;
            const isCorrect = revealed && question.answer === choice;
            const isWrong = revealed && selected && !isCorrect;
            return (
              <Pressable
                key={choice}
                onPress={() => onChoose(choice)}
                disabled={busy !== "" || revealed || !ready}
                style={{
                  borderWidth: 1,
                  borderColor: isCorrect ? "#1F4D3A" : isWrong ? "#9B2C2C" : "#D6CBB8",
                  backgroundColor: isCorrect ? "#E7F0EA" : isWrong ? "#F7E8E8" : "#EFE7D9",
                  padding: 12,
                }}
              >
                <Text style={{ lineHeight: 22 }}>{choice}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={{ marginTop: 14 }}>
          <TextInput
            value={revealed ? question.last_answer || "" : draft}
            onChangeText={onDraft}
            editable={!revealed && ready && busy === ""}
            placeholder="Write a short answer from the file…"
            placeholderTextColor="#8A8175"
            style={{
              backgroundColor: "#EFE7D9",
              borderWidth: 1,
              borderColor: "#D6CBB8",
              padding: 12,
              fontSize: 16,
              minHeight: 56,
            }}
          />
          {!revealed ? (
            <Pressable
              onPress={onSubmit}
              disabled={busy !== "" || !ready || !draft.trim()}
              style={{
                marginTop: 12,
                backgroundColor: "#9B2C2C",
                padding: 12,
                opacity: !draft.trim() ? 0.5 : 1,
              }}
            >
              <Text style={{ color: "#EFE7D9", textAlign: "center" }}>
                {busy === "answer" ? "Checking…" : "Check answer"}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
      {revealed ? (
        <View style={{ marginTop: 14, borderWidth: 1, borderColor: "#D6CBB8", backgroundColor: "#EFE7D9", padding: 12 }}>
          <Text
            style={{
              fontSize: 11,
              letterSpacing: 1.2,
              textTransform: "uppercase",
              color: question.last_correct ? "#1F4D3A" : "#9B2C2C",
            }}
          >
            {question.last_correct ? "Correct" : "Not yet"}
          </Text>
          {!question.last_correct && question.answer ? (
            <Text style={{ marginTop: 8, lineHeight: 22 }}>The file supports: {question.answer}</Text>
          ) : null}
          {question.explanation ? (
            <Text style={{ marginTop: 8, lineHeight: 22, color: "#1A1714" }}>{question.explanation}</Text>
          ) : null}
          <Pressable onPress={onNext} style={{ marginTop: 12, backgroundColor: "#221e1a", padding: 12 }}>
            <Text style={{ color: "#EFE7D9", textAlign: "center" }}>Continue</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function MasteryBlock({
  quiz,
  busy,
  ready,
  onReset,
  onRetryWeak,
}: {
  quiz: DocumentQuiz;
  busy: string;
  ready: boolean;
  onReset: () => void;
  onRetryWeak: () => void;
}) {
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={{ fontFamily: "Georgia", fontSize: 22 }}>Set complete</Text>
      <Text style={{ marginTop: 8, color: "#5C564E", lineHeight: 22 }}>
        {quiz.mastery.correct_last} of {quiz.mastery.total} correct on the latest try. Topics at 80% or above are
        marked mastered.
      </Text>
      <View style={{ marginTop: 12, gap: 10 }}>
        {quiz.mastery.by_topic.map((topic) => (
          <View key={topic.topic}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text>{topic.topic}</Text>
              <Text style={{ color: topic.mastered ? "#1F4D3A" : "#8A8175" }}>
                {topic.mastered ? "Mastered" : `${Math.round(topic.score * 100)}%`}
              </Text>
            </View>
            <View style={{ marginTop: 6, height: 6, backgroundColor: "#D6CBB8" }}>
              <View
                style={{
                  height: 6,
                  width: `${Math.round(topic.score * 100)}%`,
                  backgroundColor: topic.mastered ? "#1F4D3A" : "#221e1a",
                }}
              />
            </View>
          </View>
        ))}
      </View>
      <Pressable
        onPress={onReset}
        disabled={busy !== "" || !ready}
        style={{ marginTop: 16, borderWidth: 1, borderColor: "#221e1a", padding: 12 }}
      >
        <Text style={{ textAlign: "center" }}>{busy === "reset" ? "Restarting…" : "Practice again"}</Text>
      </Pressable>
      {quiz.mastery.weak_topics.length ? (
        <Pressable
          onPress={onRetryWeak}
          disabled={busy !== "" || !ready}
          style={{ marginTop: 8, backgroundColor: "#221e1a", padding: 12 }}
        >
          <Text style={{ color: "#EFE7D9", textAlign: "center" }}>Drill weak topics</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
