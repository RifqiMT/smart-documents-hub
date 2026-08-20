import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  api,
  type ChatMessage,
  type Document,
  type DocumentSummary,
  type GroqSettings,
} from "../../lib/api";
import { PracticePanel } from "../../lib/PracticePanel";
import { ViewOriginalButton } from "../../lib/DocumentPreview";
import { colors, fonts } from "../../lib/theme";
import { prettyCategory } from "../../lib/format";
import { Button, Card, CardBody, CardHeader, Field, FileMark, PageHero, Screen, SegmentedTabs } from "../../lib/ui";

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
  const [filesOpen, setFilesOpen] = useState(false);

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
    <Screen>
      <PageHero
        kicker={mode === "practice" ? "Practice" : "Q&A"}
        title={mode === "practice" ? "Master a file" : "Ask about a file"}
        description={
          mode === "practice"
            ? "Generate questions from an imported document and drill its topics until they stick."
            : "Write a brief of an imported document, then ask about the people, dates, amounts, and obligations in it."
        }
        highlights={
          mode === "practice"
            ? ["Multiple choice", "Short answer", "Topic mastery"]
            : ["Write a brief", "File-grounded", "Starter prompts"]
        }
        actions={
          <SegmentedTabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "ask", label: "Ask" },
              { id: "practice", label: "Practice" },
            ]}
          />
        }
      />

      {!ready && settings ? (
        <Pressable onPress={() => router.push("/(tabs)/settings")} style={{ marginTop: 16 }}>
          <Card>
            <CardHeader kicker="Language model" title="Connect a language model" description="Add a Groq API key in Settings so this workspace can write a brief, answer from the file, and generate practice questions." />
            <CardBody>
            <Text style={{ textDecorationLine: "underline", color: colors.ink, fontFamily: fonts.medium }}>Open Settings</Text>
            </CardBody>
          </Card>
        </Pressable>
      ) : null}

      <View style={{ marginTop: 22, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 11, color: colors.inactive, letterSpacing: 2, textTransform: "uppercase", fontFamily: fonts.semibold }}>
            File in view
          </Text>
          <Text style={{ marginTop: 2, fontSize: 12, color: colors.muted, fontFamily: fonts.regular }}>
            {docs.length} {docs.length === 1 ? "file" : "files"}
            {!filesOpen ? " · selected" : ""}
          </Text>
        </View>
        {docs.length > 0 ? (
          <Pressable
            onPress={() => setFilesOpen((prev) => !prev)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              borderWidth: 1,
              borderColor: colors.rule,
              borderRadius: 10,
              backgroundColor: colors.white,
              paddingHorizontal: 10,
              paddingVertical: 8,
            }}
          >
            <Text style={{ fontSize: 12, fontFamily: fonts.semibold, color: colors.ink }}>
              {filesOpen ? "Hide list" : "Browse"}
            </Text>
            <Ionicons name={filesOpen ? "chevron-up" : "chevron-down"} size={14} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {docs.length === 0 ? (
        <Text style={{ marginTop: 8, color: colors.muted, lineHeight: 22 }}>
          Bring a document in from Convert, Merge, or OCR first.
        </Text>
      ) : (
        <Card style={{ marginTop: 10, overflow: "hidden" }}>
          {(filesOpen ? docs : current ? [current] : []).map((doc, index) => {
            const active = doc.id === selected;
            const list = filesOpen ? docs : current ? [current] : [];
            return (
              <Pressable
                key={doc.id}
                onPress={() => {
                  if (!filesOpen) {
                    setFilesOpen(true);
                    return;
                  }
                  setSelected(doc.id);
                  setFilesOpen(false);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  backgroundColor: active ? "rgba(31,77,58,0.1)" : colors.white,
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: colors.rule,
                }}
              >
                <FileMark extension={doc.extension} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: fonts.medium }}>
                    {doc.original_filename}
                  </Text>
                  {doc.ocr_category ? (
                    <Text style={{ marginTop: 2, fontSize: 11, color: colors.forest }}>
                      {prettyCategory(doc.ocr_category)}
                    </Text>
                  ) : (
                    <Text style={{ marginTop: 2, fontSize: 11, color: colors.muted }}>
                      {list.length === 1 && !filesOpen ? "Tap Browse to switch files" : doc.extension}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </Card>
      )}
      {current ? (
        <View style={{ marginTop: 12 }}>
          <ViewOriginalButton document={current} />
        </View>
      ) : null}

      {mode === "practice" ? (
        <PracticePanel documentId={selected} ready={ready} />
      ) : (
        <>
      <Card style={{ marginTop: 22 }}>
        <CardHeader kicker="File brief" title="What this file contains" description="A short reading of the people, dates, amounts, and obligations named here." />
        <CardBody>
          <Button
            label={busy === "summary" ? "Reading…" : summary ? "Rewrite brief" : "Write a brief"}
            tone="ink"
            onPress={summarize}
            disabled={busy !== "" || !ready || !selected}
          />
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
        </CardBody>
      </Card>

      <Card style={{ marginTop: 16 }}>
        <CardHeader
          kicker="Ask the file"
          title="Questions"
          description={current ? `Answers come only from ${current.original_filename}.` : "Answers come only from this document’s text."}
        />
        <CardBody>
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
          <Field
            value={question}
            onChangeText={setQuestion}
            placeholder="Ask about a person, date, amount, or what this file requires…"
            multiline
            style={{ minHeight: 72, textAlignVertical: "top" }}
          />
          <Button
            label={busy === "ask" ? "Looking…" : "Ask"}
            onPress={() => void ask()}
            disabled={busy !== "" || !ready || !selected || !question.trim()}
            style={{ marginTop: 12 }}
          />
        </CardBody>
      </Card>
        </>
      )}
    </Screen>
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
