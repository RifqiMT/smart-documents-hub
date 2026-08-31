import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { api, logout, type StatsOverview } from "../../lib/api";
import { colors, fonts } from "../../lib/theme";
import { ActionTile, Button, Card, CardBody, CardFoot, PageHero, Screen, Section, SkeletonStatRow, Stat } from "../../lib/ui";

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
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([
      api.me().then((u) => setProfile({ name: u.name, email: u.email })).catch(() => {}),
      api.stats().then(setStats).catch(() => {}),
    ]).finally(() => setLoaded(true));
  }, []);

  function signOut() {
    Alert.alert("Sign out", "Leave this workspace on this device?", [
      { text: "Stay signed in", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/login");
        },
      },
    ]);
  }

  return (
    <Screen>
      <PageHero
        kicker="Workspace"
        title={profile?.name || "Documents"}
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

      <Section>
        <Card>
          <CardBody>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: colors.ink,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: colors.paper, fontFamily: fonts.bold, fontSize: 18 }}>
                  {(profile?.name || "O").trim().charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 10, letterSpacing: 1.4, textTransform: "uppercase", color: colors.stamp, fontFamily: fonts.semibold }}>
                  Signed in
                </Text>
                <Text style={{ marginTop: 3, fontFamily: fonts.semibold, fontSize: 15, color: colors.ink }} numberOfLines={1}>
                  {profile?.name || "Operator"}
                </Text>
                <Text style={{ marginTop: 2, color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                  {profile?.email || "This workspace session"}
                </Text>
              </View>
            </View>
          </CardBody>
          <CardFoot>
            <Button label="Sign out" tone="ghost" onPress={signOut} />
          </CardFoot>
        </Card>
      </Section>
    </Screen>
  );
}
