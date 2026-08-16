"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, downloadDocument, type Document } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/format";

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      setDocs(await api.documents());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(id: string) {
    await api.deleteDocument(id);
    setDocs((prev) => prev.filter((doc) => doc.id !== id));
  }

  return (
    <div>
      <h1 className="font-serif text-4xl">Library</h1>
      <p className="mt-2 text-ink/70">Every original, converted PDF, and merged packet in this workspace.</p>
      {error ? <p className="mt-4 text-stamp">{error}</p> : null}
      <div className="mt-8 overflow-hidden border border-ink/10 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#221e1a] text-paper">
            <tr>
              <th className="px-4 py-2 font-medium">File</th>
              <th className="px-4 py-2 font-medium">Kind</th>
              <th className="px-4 py-2 font-medium">Size</th>
              <th className="px-4 py-2 font-medium">Added</th>
              <th className="px-4 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-ink/50">
                  Library is empty.
                </td>
              </tr>
            ) : (
              docs.map((doc) => (
                <tr key={doc.id} className="border-t border-rule">
                  <td className="px-4 py-2">
                    <Link href={`/app/documents/${doc.id}`} className="underline">
                      {doc.original_filename}
                    </Link>
                    {doc.has_ocr ? <span className="ml-2 text-xs uppercase tracking-widest text-forest">OCR</span> : null}
                  </td>
                  <td className="px-4 py-2">{doc.kind}</td>
                  <td className="px-4 py-2">{formatBytes(doc.size_bytes)}</td>
                  <td className="px-4 py-2">{formatDate(doc.created_at)}</td>
                  <td className="px-4 py-2 text-right">
                    <button className="mr-3 underline" onClick={() => downloadDocument(doc.id, doc.original_filename)}>
                      Download
                    </button>
                    <button className="text-stamp" onClick={() => remove(doc.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
