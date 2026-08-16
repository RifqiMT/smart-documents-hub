import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { api, type StatsOverview } from "../../lib/api";

export default function StatsScreen() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .stats()
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: "#EFE7D9", padding: 20 }}>
        <Text style={{ color: "#9B2C2C" }}>{error}</Text>
      </View>
    );
  }
  if (!stats) {
    return (
      <View style={{ flex: 1, backgroundColor: "#EFE7D9", padding: 20 }}>
        <Text>Loading statistics…</Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#EFE7D9" }} contentContainerStyle={{ padding: 20 }}>
      <Text style={{ fontSize: 28, fontFamily: "Georgia" }}>Statistics</Text>
      <Row label="Documents" value={String(stats.total_documents)} />
      <Row label="PDFs" value={String(stats.total_pdfs)} />
      <Row label="OCR jobs" value={String(stats.total_ocr_jobs)} />
      <Row label="Avg confidence" value={`${Math.round(stats.avg_ocr_confidence * 100)}%`} />
      <Row label="Avg completeness" value={`${Math.round(stats.avg_completeness * 100)}%`} />
      <Text style={{ marginTop: 24, fontSize: 18, fontFamily: "Georgia" }}>Categories</Text>
      {stats.categories.length === 0 ? (
        <Text style={{ marginTop: 8, color: "#5C564E" }}>Run OCR to populate categories.</Text>
      ) : (
        stats.categories.map((row) => (
          <Row
            key={row.category}
            label={row.category.replace(/_/g, " ")}
            value={`${row.count} · ${Math.round(row.avg_confidence * 100)}% conf`}
          />
        ))
      )}
      <Text style={{ marginTop: 24, fontSize: 18, fontFamily: "Georgia" }}>Confidence buckets</Text>
      <Row label="High" value={String(stats.confidence_buckets.high ?? 0)} />
      <Row label="Medium" value={String(stats.confidence_buckets.medium ?? 0)} />
      <Row label="Low" value={String(stats.confidence_buckets.low ?? 0)} />
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "#D6CBB8", paddingVertical: 10 }}>
      <Text>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}
