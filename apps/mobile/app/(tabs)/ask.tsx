import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  api,
  type ChatMessage,
  type Document,
  type DocumentSummary,
  type GroqSettings,
} from "../../lib/api";
import { PracticePanel } from "../../lib/PracticePanel";

const STARTERS = [
  "What is this file, in one sentence?",
  "Who is named, and what is their role?",
  "Which dates, amounts, and references appear?",
  "What does this file require someone to do?",
];

export default function AskScreen() {
  const router = useRouter();
  const [docs, setDocs] = useState<Document[]>([]);
  const [selected, setSelected] = useState("");
  const [settings, setSettings] = useState<GroqSettings | null>(null);
  const [summary, setSummary] = useState<DocumentSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState<"summary" | "ask" | "">("");
  const [mode, setMode] = useState<"ask" | "practice">("ask");

  const current = docs.find((doc) => doc.id === selected);
  const ready = Boolean(settings?.configured);

  useEffect(() => {
    api
      .documents()
      .then((items) => {
        setDocs(items);
        if (items[0]) setSelected(items[0].id);
      })
      .catch((err) => Alert.alert("Library", err instanceof Error ? err.message : "Could not load files"));
    api.groqSettings().then(setSettings).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selected) {
      setSummary(null);
      setMessages([]);
      return;
    }
    api.documentSummary(selected).then(setSummary).catch(() => setSummary(null));
    api.documentChat(selected).then(setMessages).catch(() => setMessages([]));
  }, [selected]);

  async function summarize() {
    if (!selected) return;
    setBusy("summary");
    try {
      setSummary(await api.createDocumentSummary(selected));
    } catch (err) {
      Alert.alert("Brief", err instanceof Error ? err.message : "Could not write a brief of this file");
    } finally {
      setBusy("");
    }
  }

  async function ask(text?: string) {
    const nextQuestion = (text ?? question).trim();
    if (!selected || !nextQuestion || busy) return;
    setBusy("ask");
    setPending(nextQuestion);
    setQuestion("");
    try {
      const result = await api.askDocument(selected, nextQuestion);
      setMessages(result.messages);
    } catch (err) {
      Alert.alert("Question", err instanceof Error ? err.message : "Could not answer from this file");
      setQuestion(nextQuestion);
    } finally {
      setPending("");
      setBusy("");
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#EFE7D9" }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={{ color: "#9B2C2C", letterSpacing: 2, fontSize: 11, textTransform: "uppercase" }}>
        {mode === "practice" ? "Practice" : "Q&A"}
      </Text>
      <Text style={{ fontSize: 28, fontFamily: "Georgia", marginTop: 6 }}>
        {mode === "practice" ? "Master a file" : "Ask about a file"}
      </Text>
      <Text style={{ marginTop: 8, color: "#5C564E", lineHeight: 22 }}>
        {mode === "practice"
          ? "Generate questions from an imported document and drill its topics until they stick."
          : "Write a brief of an imported document, then ask about the people, dates, amounts, and obligations in it."}
      </Text>
      <View style={{ flexDirection: "row", marginTop: 16, gap: 8 }}>
        <Pressable
          onPress={() => setMode("ask")}
          style={{
            flex: 1,
            paddingVertical: 10,
            backgroundColor: mode === "ask" ? "#221e1a" : "#fff",
            borderWidth: 1,
            borderColor: "#D6CBB8",
          }}
        >
          <Text style={{ textAlign: "center", color: mode === "ask" ? "#EFE7D9" : "#1A1714" }}>Ask</Text>
        </Pressable>
        <Pressable
          onPress={() => setMode("practice")}
          style={{
            flex: 1,
            paddingVertical: 10,
            backgroundColor: mode === "practice" ? "#221e1a" : "#fff",
            borderWidth: 1,
            borderColor: "#D6CBB8",
          }}
        >
          <Text style={{ textAlign: "center", color: mode === "practice" ? "#EFE7D9" : "#1A1714" }}>Practice</Text>
        </Pressable>
      </View>

      {!ready && settings ? (
        <Pressable
          onPress={() => router.push("/(tabs)/settings")}
          style={{ marginTop: 16, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8", padding: 14 }}
        >
          <Text style={{ fontFamily: "Georgia", fontSize: 18 }}>Connect a language model</Text>
          <Text style={{ marginTop: 6, color: "#5C564E", lineHeight: 20 }}>
            Add a Groq API key in Settings. This workspace can then write a brief, answer from the file, and generate practice questions.
          </Text>
          <Text style={{ marginTop: 10, textDecorationLine: "underline" }}>Open Settings</Text>
        </Pressable>
      ) : null}

      <Text style={{ marginTop: 22, fontSize: 11, color: "#8A8175", letterSpacing: 2, textTransform: "uppercase" }}>
        File in view
      </Text>
      {docs.length === 0 ? (
        <Text style={{ marginTop: 8, color: "#5C564E", lineHeight: 22 }}>
          Bring a document in from Convert, Merge, or OCR first.
        </Text>
      ) : (
        <ScrollView horizontal style={{ marginTop: 10 }} contentContainerStyle={{ gap: 8 }} showsHorizontalScrollIndicator={false}>
          {docs.map((doc) => {
            const active = doc.id === selected;
            return (
              <Pressable
                key={doc.id}
                onPress={() => setSelected(doc.id)}
                style={{
                  backgroundColor: active ? "#221e1a" : "#fff",
                  borderWidth: 1,
                  borderColor: "#D6CBB8",
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  maxWidth: 220,
                }}
              >
                <Text numberOfLines={1} style={{ color: active ? "#EFE7D9" : "#1A1714" }}>
                  {doc.original_filename}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {mode === "practice" ? (
        <PracticePanel documentId={selected} ready={ready} />
      ) : (
        <>
      <View style={{ marginTop: 22, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8" }}>
        <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: "#D6CBB8" }}>
          <Text style={{ fontSize: 11, color: "#8A8175", letterSpacing: 1.5, textTransform: "uppercase" }}>File brief</Text>
          <Text style={{ marginTop: 4, color: "#5C564E" }}>A short reading of what this file contains.</Text>
        </View>
        <View style={{ padding: 14 }}>
          <Pressable
            onPress={summarize}
            disabled={busy !== "" || !ready || !selected}
            style={{ backgroundColor: "#221e1a", padding: 12, opacity: !ready || !selected ? 0.5 : 1 }}
          >
            <Text style={{ color: "#EFE7D9", textAlign: "center" }}>
              {busy === "summary" ? "Reading…" : summary ? "Rewrite brief" : "Write a brief"}
            </Text>
          </Pressable>
          <View style={{ marginTop: 14 }}>
            {busy === "summary" ? (
              <Text style={{ color: "#8A8175", lineHeight: 22 }}>Reading the file and gathering the main points…</Text>
            ) : summary ? (
              <FormattedBlocks text={summary.summary} />
            ) : (
              <Text style={{ color: "#8A8175", lineHeight: 22 }}>
                No brief yet. Write one to see the purpose of the file, then the people, dates, amounts, and obligations it names.
              </Text>
            )}
          </View>
        </View>
      </View>

      <View style={{ marginTop: 16, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8" }}>
        <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: "#D6CBB8" }}>
          <Text style={{ fontSize: 11, color: "#8A8175", letterSpacing: 1.5, textTransform: "uppercase" }}>Ask the file</Text>
          <Text style={{ marginTop: 4, color: "#5C564E" }}>
            {current ? `Answers come only from ${current.original_filename}.` : "Answers come only from this document’s text."}
          </Text>
        </View>
        <View style={{ padding: 14 }}>
          {messages.length === 0 && !pending ? (
            <View>
              <Text style={{ color: "#8A8175", lineHeight: 22 }}>Try a starting question, or write your own below.</Text>
              <View style={{ marginTop: 12, gap: 8 }}>
                {STARTERS.map((item) => (
                  <Pressable
                    key={item}
                    onPress={() => void ask(item)}
                    disabled={!ready || busy !== "" || !selected}
                    style={{ borderWidth: 1, borderColor: "#D6CBB8", backgroundColor: "#EFE7D9", padding: 10 }}
                  >
                    <Text>{item}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {messages.map((message) => (
                <ChatTurn key={message.id} role={message.role} content={message.content} />
              ))}
              {pending ? (
                <>
                  <ChatTurn role="user" content={pending} />
                  <Text style={{ color: "#8A8175" }}>Looking in the file…</Text>
                </>
              ) : null}
            </View>
          )}
          <TextInput
            value={question}
            onChangeText={setQuestion}
            placeholder="Ask about a person, date, amount, or what this file requires…"
            placeholderTextColor="#8A8175"
            multiline
            style={{
              marginTop: 16,
              backgroundColor: "#EFE7D9",
              borderWidth: 1,
              borderColor: "#D6CBB8",
              padding: 12,
              fontSize: 16,
              minHeight: 72,
              textAlignVertical: "top",
            }}
          />
          <Pressable
            onPress={() => void ask()}
            disabled={busy !== "" || !ready || !selected || !question.trim()}
            style={{
              marginTop: 12,
              backgroundColor: "#9B2C2C",
              padding: 12,
              opacity: !ready || !selected || !question.trim() ? 0.5 : 1,
            }}
          >
            <Text style={{ color: "#EFE7D9", textAlign: "center" }}>{busy === "ask" ? "Looking…" : "Ask"}</Text>
          </Pressable>
        </View>
      </View>
        </>
      )}
    </ScrollView>
  );
}

function ChatTurn({ role, content }: { role: string; content: string }) {
  const isUser = role === "user";
  return (
    <View style={{ alignItems: isUser ? "flex-end" : "flex-start" }}>
      <View
        style={{
          maxWidth: "92%",
          backgroundColor: isUser ? "#221e1a" : "#EFE7D9",
          borderWidth: isUser ? 0 : 1,
          borderColor: "#D6CBB8",
          padding: 10,
        }}
      >
        <Text
          style={{
            fontSize: 10,
            letterSpacing: 1.2,
            textTransform: "uppercase",
            color: isUser ? "rgba(239,231,217,0.6)" : "#8A8175",
          }}
        >
          {isUser ? "Your question" : "From the file"}
        </Text>
        {isUser ? (
          <Text style={{ marginTop: 4, color: "#EFE7D9", lineHeight: 22 }}>{content}</Text>
        ) : (
          <View style={{ marginTop: 4 }}>
            <FormattedBlocks text={content} />
          </View>
        )}
      </View>
    </View>
  );
}

function FormattedBlocks({ text }: { text: string }) {
  const blocks = useMemo(() => parseBlocks(text), [text]);
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <Text key={index} style={{ marginTop: 4, fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase", color: "#9B2C2C" }}>
              {block.text}
            </Text>
          );
        }
        if (block.type === "list") {
          return (
            <View key={index} style={{ gap: 4, paddingLeft: 4 }}>
              {block.items.map((item, itemIndex) => (
                <Text key={itemIndex} style={{ lineHeight: 22, color: "#1A1714" }}>
                  {block.ordered ? `${itemIndex + 1}. ` : "• "}
                  {item.replace(/\*\*/g, "")}
                </Text>
              ))}
            </View>
          );
        }
        return (
          <Text key={index} style={{ lineHeight: 22, color: "#1A1714" }}>
            {block.text.replace(/\*\*/g, "")}
          </Text>
        );
      })}
    </View>
  );
}

function parseBlocks(raw: string) {
  const lines = (raw || "").replace(/\r\n/g, "\n").trim().split("\n");
  const blocks: (
    | { type: "heading"; text: string }
    | { type: "paragraph"; text: string }
    | { type: "list"; ordered: boolean; items: string[] }
  )[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const headings =
    /^(brief|overview|summary|key facts|key points|facts|parties|dates|amounts|obligations|contacts|next steps|answer)$/i;

  function flushParagraph() {
    const text = paragraph.join(" ").trim();
    paragraph = [];
    if (text) blocks.push({ type: "paragraph", text });
  }
  function flushList() {
    if (list?.items.length) blocks.push({ type: "list", ordered: list.ordered, items: list.items });
    list = null;
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }
    const stripped = trimmed.replace(/^#{1,3}\s+/, "").replace(/^\*\*|\*\*$/g, "").replace(/:$/, "").trim();
    if (headings.test(stripped) || /^#{1,3}\s+/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({
        type: "heading",
        text: stripped.replace(/\w\S*/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase()),
      });
      continue;
    }
    const bullet = trimmed.match(/^[-*•]\s+(.+)/);
    if (bullet) {
      flushParagraph();
      if (!list || list.ordered) list = { ordered: false, items: [] };
      list.items.push(bullet[1]);
      continue;
    }
    const numbered = trimmed.match(/^\d+[.)]\s+(.+)/);
    if (numbered) {
      flushParagraph();
      if (!list || !list.ordered) list = { ordered: true, items: [] };
      list.items.push(numbered[1]);
      continue;
    }
    flushList();
    paragraph.push(trimmed);
  }
  flushParagraph();
  flushList();
  return blocks;
}
