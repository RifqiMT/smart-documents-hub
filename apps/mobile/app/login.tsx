import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { api, setToken } from "../lib/api";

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
    <View style={{ flex: 1, backgroundColor: "#EFE7D9", padding: 24, justifyContent: "center" }}>
      <Text style={{ letterSpacing: 3, fontSize: 11, color: "#9B2C2C", textTransform: "uppercase" }}>
        Smart Documents Hub
      </Text>
      <Text style={{ fontSize: 36, marginTop: 8, fontFamily: "Georgia" }}>Sign in</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        style={input}
        placeholder="Email"
      />
      <TextInput value={password} onChangeText={setPassword} secureTextEntry style={input} placeholder="Password" />
      {error ? <Text style={{ color: "#9B2C2C", marginTop: 8 }}>{error}</Text> : null}
      <Pressable onPress={submit} style={button}>
        <Text style={{ color: "#EFE7D9", textAlign: "center" }}>{busy ? "Signing in…" : "Enter workspace"}</Text>
      </Pressable>
    </View>
  );
}

const input = {
  marginTop: 14,
  borderWidth: 1,
  borderColor: "#D6CBB8",
  backgroundColor: "#fff",
  padding: 12,
} as const;

const button = {
  marginTop: 20,
  backgroundColor: "#1A1714",
  padding: 14,
} as const;
