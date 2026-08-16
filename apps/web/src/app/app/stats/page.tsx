"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, type StatsOverview } from "@/lib/api";
import { formatBytes, pct, prettyCategory } from "@/lib/format";

export default function StatsPage() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .stats()
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="text-stamp">{error}</p>;
  if (!stats) return <p>Loading statistics…</p>;

  const categoryData = stats.categories.map((row) => ({
    name: prettyCategory(row.category),
    count: row.count,
    confidence: Math.round(row.avg_confidence * 100),
  }));
  const typeData = Object.entries(stats.file_types).map(([name, count]) => ({ name, count }));
  const langData = Object.entries(stats.languages).map(([name, count]) => ({ name, count }));

  return (
    <div>
      <h1 className="font-serif text-4xl">Statistics</h1>
      <p className="mt-2 max-w-2xl text-ink/70">
        OCR volume, document mix, extraction completeness and engine confidence for this workspace.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card label="Documents" value={stats.total_documents} />
        <Card label="Storage" value={formatBytes(stats.total_storage_bytes)} />
        <Card label="Avg completeness" value={pct(stats.avg_completeness)} />
        <Card label="Avg processing" value={`${Math.round(stats.avg_processing_ms)} ms`} />
      </div>

      <section className="mt-10 border border-ink/10 bg-white p-5">
        <h2 className="font-serif text-2xl">Activity — last 14 days</h2>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stats.timeline}>
              <CartesianGrid stroke="#E5D9C6" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="uploads" stroke="#1A1714" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="conversions" stroke="#9B2C2C" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="merges" stroke="#1F4D3A" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="ocr_jobs" stroke="#7C5A2B" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="border border-ink/10 bg-white p-5">
          <h2 className="font-serif text-2xl">Documents by category</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData.length ? categoryData : [{ name: "None", count: 0 }]}>
                <CartesianGrid stroke="#E5D9C6" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={70} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#1A1714" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="border border-ink/10 bg-white p-5">
          <h2 className="font-serif text-2xl">File types</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeData.length ? typeData : [{ name: "none", count: 0 }]}>
                <CartesianGrid stroke="#E5D9C6" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#9B2C2C" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="border border-ink/10 bg-white p-5">
          <h2 className="font-serif text-2xl">OCR confidence mix</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex justify-between border-b border-rule py-2">
              <span>High (≥ 80%)</span>
              <span>{stats.confidence_buckets.high ?? 0}</span>
            </li>
            <li className="flex justify-between border-b border-rule py-2">
              <span>Medium (50–79%)</span>
              <span>{stats.confidence_buckets.medium ?? 0}</span>
            </li>
            <li className="flex justify-between border-b border-rule py-2">
              <span>Low (&lt; 50%)</span>
              <span>{stats.confidence_buckets.low ?? 0}</span>
            </li>
          </ul>
          <h3 className="mt-6 text-xs uppercase tracking-[0.18em] text-ink/50">Languages</h3>
          <ul className="mt-2 text-sm">
            {langData.length === 0 ? (
              <li className="text-ink/50">No OCR language data yet.</li>
            ) : (
              langData.map((row) => (
                <li key={row.name} className="flex justify-between border-b border-rule py-1">
                  <span>{row.name}</span>
                  <span>{row.count}</span>
                </li>
              ))
            )}
          </ul>
        </section>
        <section className="border border-ink/10 bg-white p-5">
          <h2 className="font-serif text-2xl">Most extracted fields</h2>
          <table className="mt-4 w-full text-left text-sm">
            <thead>
              <tr className="text-ink/50">
                <th className="py-2 font-medium">Field</th>
                <th className="py-2 font-medium">Count</th>
              </tr>
            </thead>
            <tbody>
              {stats.top_fields.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-4 text-ink/50">
                    Run OCR to populate field coverage.
                  </td>
                </tr>
              ) : (
                stats.top_fields.map((row) => (
                  <tr key={row.field} className="border-t border-rule">
                    <td className="py-2">{prettyCategory(row.field)}</td>
                    <td className="py-2">{row.count}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {stats.categories.length ? (
            <div className="mt-6">
              <h3 className="text-xs uppercase tracking-[0.18em] text-ink/50">Category quality</h3>
              <table className="mt-2 w-full text-left text-sm">
                <thead>
                  <tr className="text-ink/50">
                    <th className="py-1 font-medium">Category</th>
                    <th className="py-1 font-medium">Avg conf.</th>
                    <th className="py-1 font-medium">Complete</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.categories.map((row) => (
                    <tr key={row.category} className="border-t border-rule">
                      <td className="py-1">{prettyCategory(row.category)}</td>
                      <td className="py-1">{pct(row.avg_confidence)}</td>
                      <td className="py-1">{pct(row.avg_completeness)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-ink/10 bg-white px-4 py-5">
      <p className="text-xs uppercase tracking-[0.18em] text-ink/50">{label}</p>
      <p className="mt-2 font-serif text-3xl">{value}</p>
    </div>
  );
}
