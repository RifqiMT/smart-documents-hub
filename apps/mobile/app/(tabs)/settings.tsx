import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { api, type GroqSettings } from "../../lib/api";
import { colors } from "../../lib/theme";
import { Button, Card, CardBody, CardFoot, CardHeader, Field, PageHero, Screen, Section } from "../../lib/ui";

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
    <Screen>
      <PageHero
        kicker="Workspace"
        title="Settings"
        description="Connect a language model so this workspace can brief, answer, and generate practice questions."
        highlights={["Groq API key", "Model pick", "Brief & Q&A"]}
      />

      <Section>
      <Card>
        <CardHeader
          kicker="Language model"
          title="Groq"
          description={settings?.configured ? `Connected · ${settings.hint}` : "Not connected"}
          right={
            <Text style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", color: settings?.configured ? colors.forest : colors.inactive }}>
              {settings?.configured ? "On" : "Off"}
            </Text>
          }
        />
        <CardBody>
          <Text style={{ fontSize: 11, color: colors.inactive, letterSpacing: 2, textTransform: "uppercase" }}>API key</Text>
          <Field
            value={apiKey}
            onChangeText={setApiKey}
            placeholder={settings?.configured ? "Paste a new key to replace the saved one" : "gsk_…"}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={{ marginTop: 8, color: colors.inactive, fontSize: 12, lineHeight: 18 }}>
            Create a key at console.groq.com, then paste it here. It is stored encrypted and is never shown in full again.
          </Text>

          <Text style={{ marginTop: 20, fontSize: 11, color: colors.inactive, letterSpacing: 2, textTransform: "uppercase" }}>
            Reply style
          </Text>
          <View style={{ marginTop: 8, gap: 8 }}>
            {options.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => setModel(item.id)}
                style={{
                  backgroundColor: model === item.id ? colors.rail : colors.paper,
                  borderWidth: 1,
                  borderColor: colors.rule,
                  padding: 12,
                }}
              >
                <Text style={{ color: model === item.id ? colors.paper : colors.ink }}>{item.label}</Text>
                {item.note ? (
                  <Text style={{ marginTop: 4, color: model === item.id ? "rgba(239,231,217,0.7)" : colors.inactive, fontSize: 12 }}>
                    {item.note}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
          {message ? <Text style={{ marginTop: 16, color: colors.forest }}>{message}</Text> : null}
        </CardBody>
        <CardFoot>
          <Button
            label={busy ? "Saving…" : settings?.configured && !apiKey.trim() ? "Save model" : "Save key"}
            onPress={save}
            disabled={busy}
          />
          {settings?.configured ? (
            <Button label="Remove key" tone="ghost" onPress={clearKey} disabled={busy} style={{ marginTop: 12 }} />
          ) : null}
        </CardFoot>
      </Card>
      </Section>
    </Screen>
  );
}
