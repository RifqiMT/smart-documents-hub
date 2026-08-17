"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DocumentAi } from "../DocumentAi";
import { api, type Document } from "@/lib/api";
import { formatBytes } from "@/lib/format";

export default function AskPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .documents()
      .then((items) => {
        setDocs(items);
        if (items[0]) setSelected(items[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the library"));
  }, []);

  const current = docs.find((doc) => doc.id === selected);

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-stamp">Q&amp;A</p>
      <h1 className="mt-2 font-serif text-4xl">Ask about a file</h1>
      <p className="mt-2 max-w-2xl text-ink/70">
        Choose an imported document, write a brief of what it contains, then ask about the people,
        dates, amounts, and obligations in it. Answers stay inside this file. To drill the material
        instead, open{" "}
        <Link href="/app/practice" className="underline">
          Practice
        </Link>
        .
      </p>
      {error ? <p className="mt-4 text-sm text-stamp">{error}</p> : null}
      {docs.length === 0 ? (
        <div className="mt-8 border border-ink/10 bg-white p-6">
          <p className="font-serif text-2xl">No files in the library yet</p>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink/65">
            Bring a document in from Convert, Merge, or OCR. Once it is in the library, you can
            write a brief and ask questions here.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-sm">
            <Link href="/app/convert" className="bg-ink px-4 py-2 text-paper">
              Convert a file
            </Link>
            <Link href="/app/ocr" className="border border-ink px-4 py-2">
              Run OCR
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-8">
            <p className="text-xs uppercase tracking-[0.2em] text-ink/50">File in view</p>
            <ul className="mt-3 max-h-56 divide-y divide-rule overflow-auto border border-ink/10 bg-white">
              {docs.map((doc) => {
                const active = doc.id === selected;
                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(doc.id)}
                      className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm ${
                        active ? "bg-forest/10" : "hover:bg-white"
                      }`}
                    >
                      <span>
                        <span className="font-medium">{doc.original_filename}</span>
                        <span className="ml-2 text-ink/50">
                          {doc.extension} · {formatBytes(doc.size_bytes)}
                        </span>
                      </span>
                      <span className="text-[10px] uppercase tracking-widest text-ink/45">
                        {active ? "In view" : "Open"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          {selected ? <DocumentAi documentId={selected} filename={current?.original_filename} /> : null}
        </>
      )}
    </div>
  );
}
