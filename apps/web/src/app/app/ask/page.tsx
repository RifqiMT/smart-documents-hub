"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DocumentAi } from "../DocumentAi";
import { api, type Document } from "@/lib/api";
import { MessageSquareText } from "lucide-react";
import { Alert, EmptyState, FeatureSection, PageHeader, SkeletonDesk } from "@/components/ui";
import { FilePickerRail } from "@/components/FilePickerRail";

export default function AskPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .documents()
      .then((items) => {
        setDocs(items);
        if (items[0]) setSelected(items[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the library"))
      .finally(() => setLoaded(true));
  }, []);

  const current = docs.find((doc) => doc.id === selected);

  return (
    <div>
      <PageHeader
        kicker="Q&A"
        title="Ask about a file"
        description="Choose an imported document, write a brief, then ask about the people, dates, amounts, and obligations in it."
        icon={MessageSquareText}
        highlights={["Write a brief", "File-grounded answers", "Starter prompts", "Groq model"]}
        steps={["Pick a library file", "Generate a brief", "Ask your question"]}
      />
      <Alert>{error}</Alert>
      {!loaded ? (
        <FeatureSection className="mt-6">
          <SkeletonDesk />
        </FeatureSection>
      ) : docs.length === 0 ? (
        <EmptyState
          title="No files in the library yet"
          body="Bring a document in from Convert, Merge, or OCR. Once it is in the library, you can write a brief and ask questions here."
          actions={
            <>
              <Link href="/app/convert" className="btn-ink">
                Convert a file
              </Link>
              <Link href="/app/ocr" className="btn-ghost">
                Run OCR
              </Link>
            </>
          }
        />
      ) : (
        <FeatureSection className="desk-wide mt-6" delay={1}>
          <FilePickerRail docs={docs} selectedId={selected} onSelect={setSelected} />
          {selected ? <DocumentAi documentId={selected} filename={current?.original_filename} /> : null}
        </FeatureSection>
      )}
    </div>
  );
}
