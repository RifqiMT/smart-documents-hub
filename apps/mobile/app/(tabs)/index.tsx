import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api, clearToken, type StatsOverview } from "../../lib/api";
import { colors, fonts } from "../../lib/theme";
import { ActionTile, PageHero, Screen, Section, SkeletonStatRow, Stat } from "../../lib/ui";

const ACTIONS = [
  { href: "/(tabs)/convert", title: "Convert", body: "PDF, Word, Excel, images." },
  { href: "/(tabs)/merge", title: "Merge", body: "Stitch files into one PDF." },
  { href: "/(tabs)/ocr", title: "OCR", body: "Extract structured JSON." },
  { href: "/(tabs)/library", title: "Library", body: "Browse files and details." },
  { href: "/(tabs)/ask", title: "Q&A", body: "Ask or practice a file." },
  { href: "/(tabs)/stats", title: "Statistics", body: "Volume, confidence, time." },
  { href: "/(tabs)/settings", title: "Settings", body: "Connect a Groq model." },
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [name, setName] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([api.me().then((u) => setName(u.name)).catch(() => {}), api.stats().then(setStats).catch(() => {})]).finally(
      () => setLoaded(true)
    );
  }, []);

  async function logout() {
    await clearToken();
    router.replace("/login");
  }

  return (
    <Screen>
      <PageHero
        kicker="Workspace"
        title={name || "Documents"}
        description="Capture or attach files, convert and merge to PDF, then run OCR on the same packet."
        highlights={["Convert", "Merge", "OCR", "Library"]}
      />

      <Section>
        {!loaded ? (
          <>
            <SkeletonStatRow />
            <View style={{ marginTop: 10 }}>
              <SkeletonStatRow />
            </View>
          </>
        ) : (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Stat label="Docs" value={stats?.total_documents ?? 0} />
          <Stat label="PDFs" value={stats?.total_pdfs ?? 0} />
          <Stat label="OCR" value={stats?.total_ocr_jobs ?? 0} />
        </View>
        )}
      </Section>

      <Section>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {ACTIONS.map((item) => (
            <ActionTile key={item.href} title={item.title} body={item.body} onPress={() => router.push(item.href)} />
          ))}
        </View>
      </Section>

      <Pressable onPress={logout} style={{ marginTop: 28 }}>
        <Text style={{ textDecorationLine: "underline", color: colors.ink, fontFamily: fonts.medium }}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}
