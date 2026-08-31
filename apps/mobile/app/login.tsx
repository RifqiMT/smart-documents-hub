import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { api, setToken } from "../lib/api";
import { colors } from "../lib/theme";
import { Body, Button, Card, CardBody, CardHeader, Field, Kicker, Screen, SecretField, Title } from "../lib/ui";

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("demo@example.com");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const token = await api.login(email, password);
      await setToken(token.access_token);
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", minHeight: 520 }}>
        <Kicker>Smart Documents Hub</Kicker>
        <Title>Sign in</Title>
        <Body>Use the demo account, or your workspace credentials.</Body>
        <Card style={{ padding: 0, marginTop: 24 }}>
          <CardHeader kicker="Access" title="Sign in" description="Demo account is prefilled for evaluation." />
          <CardBody>
          <Text style={{ fontSize: 13, color: colors.muted }}>Email</Text>
          <Field
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="Email"
          />
          <Text style={{ marginTop: 14, fontSize: 13, color: colors.muted }}>Password</Text>
          <SecretField value={password} onChangeText={setPassword} placeholder="Password" />
          {error ? <Text style={{ color: colors.stamp, marginTop: 12 }}>{error}</Text> : null}
          <Button label={busy ? "Signing in…" : "Enter workspace"} tone="ink" onPress={submit} disabled={busy} style={{ marginTop: 18 }} />
          </CardBody>
        </Card>
      </View>
    </Screen>
  );
}
