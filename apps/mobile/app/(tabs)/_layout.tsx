import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: "#221e1a" },
        headerTintColor: "#EFE7D9",
        tabBarActiveTintColor: "#9B2C2C",
        tabBarInactiveTintColor: "#8A8175",
        tabBarStyle: { backgroundColor: "#EFE7D9", borderTopColor: "#D6CBB8" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="convert" options={{ title: "Convert" }} />
      <Tabs.Screen name="merge" options={{ title: "Merge" }} />
      <Tabs.Screen name="ocr" options={{ title: "OCR" }} />
      <Tabs.Screen name="ask" options={{ title: "Q&A" }} />
      <Tabs.Screen name="stats" options={{ title: "Stats" }} />
      <Tabs.Screen name="settings" options={{ title: "Settings" }} />
    </Tabs>
  );
}
