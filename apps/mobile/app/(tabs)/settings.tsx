import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { api, type GroqSettings } from "../../lib/api";

export default function SettingsScreen() {
  const [settings, setSettings] = useState<GroqSettings | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api
      .groqSettings()
      .then((value) => {
        setSettings(value);
        setModel(value.model);
      })
      .catch((err) => Alert.alert("Settings", err instanceof Error ? err.message : "Could not load settings"));
  }, []);

  const options = settings?.choices?.length
    ? settings.choices
    : (settings?.models || []).map((id) => ({ id, label: id.replace(/[-_/]/g, " "), note: "" }));

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const next = await api.saveGroqSettings({
        api_key: apiKey.trim() || undefined,
        model: model || undefined,
      });
      setSettings(next);
      setModel(next.model);
      setApiKey("");
      setMessage(apiKey.trim() ? "Key saved. You can now ask about files and generate practice questions." : "Model updated.");
    } catch (err) {
      Alert.alert("Save failed", err instanceof Error ? err.message : "Could not save the key");
    } finally {
      setBusy(false);
    }
  }

  async function clearKey() {
    setBusy(true);
    setMessage("");
    try {
      const next = await api.clearGroqSettings();
      setSettings(next);
      setMessage("The saved key has been removed from this workspace.");
    } catch (err) {
      Alert.alert("Remove failed", err instanceof Error ? err.message : "Could not remove the key");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#EFE7D9" }} contentContainerStyle={{ padding: 20 }}>
      <Text style={{ fontSize: 28, fontFamily: "Georgia" }}>Settings</Text>
      <Text style={{ marginTop: 8, color: "#5C564E", lineHeight: 22 }}>
        Connect a language model so this workspace can write a brief of an imported file, answer questions from its contents, and generate practice questions.
      </Text>

      <View style={{ marginTop: 20, backgroundColor: "#fff", borderWidth: 1, borderColor: "#D6CBB8" }}>
        <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: "#D6CBB8", flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
          <View>
            <Text style={{ fontSize: 11, color: "#9B2C2C", letterSpacing: 1.5, textTransform: "uppercase" }}>Language model</Text>
            <Text style={{ marginTop: 4, fontFamily: "Georgia", fontSize: 22 }}>Groq</Text>
          </View>
          <Text style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", color: settings?.configured ? "#1F4D3A" : "#8A8175" }}>
            {settings?.configured ? `Connected · ${settings.hint}` : "Not connected"}
          </Text>
        </View>
        <View style={{ padding: 14 }}>
          <Text style={{ fontSize: 11, color: "#8A8175", letterSpacing: 2, textTransform: "uppercase" }}>API key</Text>
          <TextInput
            value={apiKey}
            onChangeText={setApiKey}
            placeholder={settings?.configured ? "Paste a new key to replace the saved one" : "gsk_…"}
            placeholderTextColor="#8A8175"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              marginTop: 8,
              backgroundColor: "#EFE7D9",
              borderWidth: 1,
              borderColor: "#D6CBB8",
              padding: 12,
              fontSize: 16,
            }}
          />
          <Text style={{ marginTop: 8, color: "#8A8175", fontSize: 12, lineHeight: 18 }}>
            Create a key at console.groq.com, then paste it here. It is stored encrypted and is never shown in full again.
          </Text>

          <Text style={{ marginTop: 20, fontSize: 11, color: "#8A8175", letterSpacing: 2, textTransform: "uppercase" }}>
            Reply style
          </Text>
          <View style={{ marginTop: 8, gap: 8 }}>
            {options.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => setModel(item.id)}
                style={{
                  backgroundColor: model === item.id ? "#221e1a" : "#EFE7D9",
                  borderWidth: 1,
                  borderColor: "#D6CBB8",
                  padding: 12,
                }}
              >
                <Text style={{ color: model === item.id ? "#EFE7D9" : "#1A1714" }}>{item.label}</Text>
                {item.note ? (
                  <Text style={{ marginTop: 4, color: model === item.id ? "rgba(239,231,217,0.7)" : "#8A8175", fontSize: 12 }}>
                    {item.note}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
          {message ? <Text style={{ marginTop: 16, color: "#1F4D3A" }}>{message}</Text> : null}
          <Pressable
            onPress={save}
            disabled={busy}
            style={{ marginTop: 20, backgroundColor: "#9B2C2C", padding: 14, opacity: busy ? 0.5 : 1 }}
          >
            <Text style={{ color: "#EFE7D9", textAlign: "center" }}>
              {busy ? "Saving…" : settings?.configured && !apiKey.trim() ? "Save model" : "Save key"}
            </Text>
          </Pressable>
          {settings?.configured ? (
            <Pressable onPress={clearKey} disabled={busy} style={{ marginTop: 12, borderWidth: 1, borderColor: "#1A1714", padding: 14 }}>
              <Text style={{ textAlign: "center" }}>Remove key</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}
