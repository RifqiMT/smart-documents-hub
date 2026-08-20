"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DocumentPractice } from "../DocumentPractice";
import { api, type Document } from "@/lib/api";
import { GraduationCap } from "lucide-react";
import { Alert, EmptyState, FeatureSection, PageHeader, SkeletonDesk } from "@/components/ui";
import { FilePickerRail } from "@/components/FilePickerRail";

export default function PracticePage() {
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
        kicker="Practice"
        title="Master a file"
        description="Generate questions from an imported document and drill topics until you can answer them from memory."
        icon={GraduationCap}
        highlights={["Multiple choice", "Short answer", "Topic mastery", "File-grounded"]}
        steps={["Choose a library file", "Generate questions", "Track mastery by topic"]}
      />
      <Alert>{error}</Alert>
      {!loaded ? (
        <FeatureSection className="mt-6">
          <SkeletonDesk />
        </FeatureSection>
      ) : docs.length === 0 ? (
        <EmptyState
          title="No files in the library yet"
          body="Bring a document in from Convert, Merge, or OCR. Once it is in the library, you can generate practice questions from it."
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
          {selected ? <DocumentPractice documentId={selected} filename={current?.original_filename} /> : null}
        </FeatureSection>
      )}
    </div>
  );
}
