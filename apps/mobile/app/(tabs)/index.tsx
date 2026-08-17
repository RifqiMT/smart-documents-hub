import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { api, clearToken, type StatsOverview } from "../../lib/api";

export default function HomeScreen() {
  const router = useRouter();
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [name, setName] = useState("");

  useEffect(() => {
    api.me().then((u) => setName(u.name)).catch(() => {});
    api.stats().then(setStats).catch(() => {});
  }, []);

  async function logout() {
    await clearToken();
    router.replace("/login");
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#EFE7D9" }} contentContainerStyle={{ padding: 20 }}>
      <Text style={{ color: "#9B2C2C", letterSpacing: 2, fontSize: 11, textTransform: "uppercase" }}>Workspace</Text>
      <Text style={{ fontSize: 32, fontFamily: "Georgia", marginTop: 6 }}>{name || "Documents"}</Text>
      <Text style={{ marginTop: 8, color: "#5C564E", lineHeight: 22 }}>
        Capture or attach files, convert and merge to PDF, then run OCR classification on the same packet.
      </Text>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 20 }}>
        <Card label="Docs" value={stats?.total_documents ?? 0} />
        <Card label="PDFs" value={stats?.total_pdfs ?? 0} />
        <Card label="OCR" value={stats?.total_ocr_jobs ?? 0} />
      </View>
      <Pressable
        onPress={() => router.push("/(tabs)/ask")}
        style={{ marginTop: 20, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8", padding: 14 }}
      >
        <Text style={{ fontFamily: "Georgia", fontSize: 18 }}>Ask or practice a file</Text>
        <Text style={{ marginTop: 4, color: "#5C564E" }}>
          Write a brief, ask about the contents, or generate questions to master the topics.
        </Text>
      </Pressable>
      <Pressable
        onPress={() => router.push("/(tabs)/settings")}
        style={{ marginTop: 10, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8", padding: 14 }}
      >
        <Text style={{ fontFamily: "Georgia", fontSize: 18 }}>Language model</Text>
        <Text style={{ marginTop: 4, color: "#5C564E" }}>Connect Groq with an API key so this workspace can read a file with you.</Text>
      </Pressable>
      <Pressable onPress={logout} style={{ marginTop: 28 }}>
        <Text style={{ textDecorationLine: "underline" }}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

function Card({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8", padding: 12 }}>
      <Text style={{ fontSize: 11, color: "#8A8175", textTransform: "uppercase" }}>{label}</Text>
      <Text style={{ fontSize: 28, fontFamily: "Georgia", marginTop: 6 }}>{value}</Text>
    </View>
  );
}
