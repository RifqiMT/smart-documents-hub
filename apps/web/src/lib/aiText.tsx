import type { ReactNode } from "react";

/** Parse operations-desk briefs and answers into headings, paragraphs, and lists. */

export type TextBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] };

const HEADINGS =
  /^(brief|overview|summary|key facts|key points|facts|parties|dates|amounts|obligations|contacts|next steps|answer)$/i;

export const QUESTION_STARTERS = [
  "What is this file, in one sentence?",
  "Who is named, and what is their role?",
  "Which dates, amounts, and references appear?",
  "What does this file require someone to do?",
];

export function parseAiText(raw: string): TextBlock[] {
  const lines = (raw || "").replace(/\r\n/g, "\n").trim().split("\n");
  const blocks: TextBlock[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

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
    const heading = matchHeading(trimmed);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", text: heading });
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

function matchHeading(line: string): string | null {
  const stripped = line
    .replace(/^#{1,3}\s+/, "")
    .replace(/^\*\*|\*\*$/g, "")
    .replace(/:$/, "")
    .trim();
  if (HEADINGS.test(stripped)) return titleCase(stripped);
  if (/^#{1,3}\s+/.test(line)) return stripped;
  return null;
}

function titleCase(value: string): string {
  return value.replace(/\w\S*/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase());
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-medium text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

export function FormattedText({ text, compact = false }: { text: string; compact?: boolean }) {
  const blocks = parseAiText(text);
  if (!blocks.length) return null;
  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <p
              key={index}
              className="pt-1 text-[11px] font-medium uppercase tracking-[0.18em] text-stamp"
            >
              {block.text}
            </p>
          );
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List
              key={index}
              className={`space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink/90 ${
                block.ordered ? "list-decimal" : "list-disc"
              }`}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{inline(item)}</li>
              ))}
            </List>
          );
        }
        return (
          <p key={index} className="text-[15px] leading-relaxed text-ink/90">
            {inline(block.text)}
          </p>
        );
      })}
    </div>
  );
}

export function modelLabel(
  modelId: string,
  options?: { id: string; label: string; note?: string }[]
): string {
  return options?.find((item) => item.id === modelId)?.label || modelId.replace(/[-_/]/g, " ");
}
