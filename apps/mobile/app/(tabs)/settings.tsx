import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { api, logout, type GroqSettings } from "../../lib/api";
import { colors, fonts, radius } from "../../lib/theme";
import { Button, Card, CardBody, CardFoot, CardHeader, Field, PageHero, Screen, SecretField, Section, SegmentedTabs } from "../../lib/ui";

type Tab = "profile" | "password" | "model";

function passwordStrength(value: string) {
  if (!value) return 0;
  if (value.length < 8) return 1;
  if (value.length < 12) return 2;
  return 3;
}

function passwordStrengthLabel(score: number) {
  if (score <= 0) return "Enter at least eight characters.";
  if (score === 1) return "Too short — add more characters.";
  if (score === 2) return "Usable. A longer password is stronger.";
  return "Strong enough for this desk.";
}

function meterColor(score: number) {
  if (score === 1) return colors.stamp;
  if (score === 2) return colors.sepia;
  return colors.forest;
}

export default function SettingsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("profile");
  const [profile, setProfile] = useState<{ name: string; email: string; created_at?: string; groq_configured?: boolean } | null>(null);
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [settings, setSettings] = useState<GroqSettings | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [nameBusy, setNameBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nameMessage, setNameMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    api
      .me()
      .then((value) => {
        setProfile({
          name: value.name,
          email: value.email,
          created_at: value.created_at,
          groq_configured: value.groq_configured,
        });
        setName(value.name);
      })
      .catch(() => {});
    api
      .groqSettings()
      .then((value) => {
        setSettings(value);
        setModel(value.model);
      })
      .catch((err) => Alert.alert("Settings", err instanceof Error ? err.message : "Could not load settings"));
  }, []);

  const memberSince = useMemo(() => {
    if (!profile?.created_at) return null;
    return new Date(profile.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }, [profile?.created_at]);

  const initial = (name.trim() || profile?.name || "O").charAt(0).toUpperCase();
  const nameDirty = name.trim() !== (profile?.name || "").trim();
  const passwordMatch = Boolean(newPassword && confirmPassword && newPassword === confirmPassword);
  const passwordMismatch = Boolean(confirmPassword && newPassword !== confirmPassword);
  const strength = passwordStrength(newPassword);
  const passwordReady = Boolean(currentPassword && newPassword.length >= 8 && passwordMatch);
  const groqReady = settings?.configured
    ? Boolean(apiKey.trim() || (model && model !== settings.model))
    : Boolean(apiKey.trim());
  const options = settings?.choices?.length
    ? settings.choices
    : (settings?.models || []).map((id) => ({ id, label: id.replace(/[-_/]/g, " "), note: "" }));
  const modelOn = Boolean(profile?.groq_configured || settings?.configured);

  async function signOut() {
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

  async function saveName() {
    const nextName = name.trim();
    if (!nextName) {
      Alert.alert("Display name", "Enter a display name.");
      return;
    }
    setNameBusy(true);
    setNameMessage("");
    try {
      const next = await api.updateProfile({ name: nextName });
      setProfile({ name: next.name, email: next.email, created_at: next.created_at, groq_configured: next.groq_configured });
      setName(next.name);
      setNameMessage("Display name updated.");
    } catch (err) {
      Alert.alert("Save failed", err instanceof Error ? err.message : "Could not update the name");
    } finally {
      setNameBusy(false);
    }
  }

  async function savePassword() {
    if (newPassword !== confirmPassword) {
      Alert.alert("Password", "The new passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    setPasswordMessage("");
    try {
      await api.changePassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password updated. Use it the next time you sign in.");
    } catch (err) {
      Alert.alert("Update failed", err instanceof Error ? err.message : "Could not update the password");
    } finally {
      setPasswordBusy(false);
    }
  }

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
      setProfile((current) => (current ? { ...current, groq_configured: next.configured } : current));
      setMessage(apiKey.trim() ? "Key saved. You can now ask about files and generate practice questions." : "Model updated.");
    } catch (err) {
      Alert.alert("Save failed", err instanceof Error ? err.message : "Could not save the key");
    } finally {
      setBusy(false);
    }
  }

  async function clearKey() {
    Alert.alert("Remove API key", "Briefs, Q&A, and practice questions will stop working until you add a key again.", [
      { text: "Keep key", style: "cancel" },
      {
        text: "Remove key",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          setMessage("");
          try {
            const next = await api.clearGroqSettings();
            setSettings(next);
            setProfile((current) => (current ? { ...current, groq_configured: false } : current));
            setMessage("The saved key has been removed from this workspace.");
          } catch (err) {
            Alert.alert("Remove failed", err instanceof Error ? err.message : "Could not remove the key");
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <Screen>
      <PageHero
        kicker="Workspace"
        title="Settings"
        description="Keep this operator current: name on the desk, a new password when needed, and a language model for briefs and practice."
        highlights={["Display name", "Password", "Groq API key", "Reply style"]}
        steps={[
          "Confirm the signed-in profile on this device.",
          "Update the display name or set a new password.",
          "Connect Groq and pick how the model should reply.",
        ]}
      />

      <Section style={styles.block}>
        <Card>
          <View style={styles.identity}>
            <View style={styles.identityRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initial}</Text>
                <View style={[styles.avatarDot, { backgroundColor: modelOn ? colors.forest : colors.rule }]} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.signedIn}>Signed in</Text>
                <Text style={styles.identityName} numberOfLines={1}>
                  {profile?.name || "Operator"}
                </Text>
                <Text style={styles.identityEmail} numberOfLines={1}>
                  {profile?.email || "This workspace session"}
                </Text>
                {memberSince ? <Text style={styles.identityMeta}>On this desk since {memberSince}</Text> : null}
              </View>
            </View>
            <View style={styles.identityActions}>
              <View style={[styles.pill, modelOn ? styles.pillOn : styles.pillOff]}>
                <Text style={[styles.pillText, modelOn ? styles.pillOnText : styles.pillOffText]}>{modelOn ? "Model on" : "Model off"}</Text>
              </View>
              <Pressable onPress={signOut} style={styles.signOut} accessibilityRole="button" accessibilityLabel="Sign out">
                <Ionicons name="log-out-outline" size={16} color={colors.ink} />
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.tocNav}>
            <SegmentedTabs
              value={tab}
              onChange={setTab}
              options={[
                { id: "profile", label: "Profile" },
                { id: "password", label: "Password" },
                { id: "model", label: "Model" },
              ]}
            />
          </View>
        </Card>
      </Section>

      {tab === "profile" ? (
        <Section style={styles.block}>
          <Card>
            <CardHeader
              kicker="Profile"
              title="Display name"
              description="This name appears on this desk. Email stays the sign-in identifier."
            />
            <CardBody>
              <Text style={styles.label}>Display name</Text>
              <Field
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  setNameMessage("");
                }}
                placeholder="Display name"
                autoCapitalize="words"
                maxLength={120}
              />
              <View style={styles.hintRow}>
                <Text style={styles.hint}>{name.length}/120</Text>
                <Text style={[styles.hint, nameDirty ? styles.hintWarn : styles.hintOk]}>
                  {nameDirty ? "Unsaved change" : "Matches the saved name"}
                </Text>
              </View>
              {nameMessage ? <Text style={styles.success}>{nameMessage}</Text> : null}
            </CardBody>
            <CardFoot>
              <Button label={nameBusy ? "Saving…" : "Save name"} tone="ink" onPress={saveName} disabled={nameBusy || !nameDirty} />
            </CardFoot>
          </Card>
        </Section>
      ) : null}

      {tab === "password" ? (
        <Section style={styles.block}>
          <Card>
            <CardHeader
              kicker="Sign-in"
              title="Password"
              description="Set a new password of at least eight characters. You will use it the next time you enter this workspace."
            />
            <CardBody>
              <Text style={styles.label}>Current password</Text>
              <SecretField value={currentPassword} onChangeText={setCurrentPassword} placeholder="Current password" />
              <Text style={[styles.label, { marginTop: 22 }]}>New password</Text>
              <SecretField
                value={newPassword}
                onChangeText={(value) => {
                  setNewPassword(value);
                  setPasswordMessage("");
                }}
                placeholder="At least 8 characters"
              />
              <View style={styles.meter} accessibilityRole="adjustable" accessibilityLabel="Password length">
                {[1, 2, 3].map((step) => (
                  <View
                    key={step}
                    style={[styles.meterSeg, strength >= step ? { backgroundColor: meterColor(strength) } : null]}
                  />
                ))}
              </View>
              <Text style={styles.hint}>{passwordStrengthLabel(strength)}</Text>
              <Text style={[styles.label, { marginTop: 22 }]}>Confirm new password</Text>
              <SecretField
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  setPasswordMessage("");
                }}
                placeholder="Repeat new password"
              />
              {passwordMatch ? <Text style={styles.success}>Passwords match</Text> : null}
              {passwordMismatch ? <Text style={styles.warn}>The new passwords do not match yet.</Text> : null}
              <Text style={[styles.hint, { marginTop: 10 }]}>
                Use the eye to check what you typed. The stored password is hashed and cannot be shown.
              </Text>
              {passwordMessage ? <Text style={styles.success}>{passwordMessage}</Text> : null}
            </CardBody>
            <CardFoot>
              <Button
                label={passwordBusy ? "Updating…" : "Update password"}
                tone="ink"
                onPress={savePassword}
                disabled={passwordBusy || !passwordReady}
              />
            </CardFoot>
          </Card>
        </Section>
      ) : null}

      {tab === "model" ? (
        <Section style={styles.block}>
          <Card>
            <CardHeader
              kicker="Language model"
              title="Groq"
              description={settings?.configured ? `Connected · ${settings.hint}` : "Not connected — briefs, Q&A, and practice stay off until a key is saved."}
              right={
                <View style={[styles.pill, settings?.configured ? styles.pillOn : styles.pillOff]}>
                  <Text style={[styles.pillText, settings?.configured ? styles.pillOnText : styles.pillOffText]}>
                    {settings?.configured ? "On" : "Off"}
                  </Text>
                </View>
              }
            />
            <CardBody>
              <View style={[styles.banner, settings?.configured ? styles.bannerOn : styles.bannerOff]}>
                <Text style={[styles.bannerText, settings?.configured ? { color: colors.forest } : null]}>
                  {settings?.configured
                    ? "This workspace can brief, answer, and generate practice questions from a file."
                    : "Paste a Groq key to turn the reader on for this operator."}
                </Text>
              </View>
              <Text style={[styles.label, { marginTop: 22 }]}>API key</Text>
              <SecretField
                value={apiKey}
                onChangeText={setApiKey}
                placeholder={settings?.configured ? "Paste a new key to replace the saved one" : "gsk_…"}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={[styles.hint, { marginTop: 8 }]}>
                Create a key at console.groq.com, then paste it here. It is stored encrypted and is never shown in full again.
              </Text>
              <Text style={[styles.label, { marginTop: 24 }]}>Reply style</Text>
              <View style={{ marginTop: 10, gap: 10 }}>
                {options.map((item) => {
                  const selected = model === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setModel(item.id)}
                      style={[styles.model, selected && styles.modelOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.modelLabel}>{item.label}</Text>
                        {item.note ? <Text style={styles.modelNote}>{item.note}</Text> : null}
                      </View>
                      {selected ? (
                        <Ionicons name="checkmark-circle" size={20} color={colors.forest} />
                      ) : (
                        <View style={styles.modelEmpty} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.hint, { marginTop: 8 }]}>Faster models reply sooner. Larger models read denser files more carefully.</Text>
              {message ? <Text style={styles.success}>{message}</Text> : null}
            </CardBody>
            <CardFoot>
              <Button
                label={busy ? "Saving…" : settings?.configured && !apiKey.trim() ? "Save model" : "Save key"}
                onPress={save}
                disabled={busy || !groqReady}
              />
              {settings?.configured ? (
                <Button label="Remove key" tone="ghost" onPress={clearKey} disabled={busy} style={{ marginTop: 12 }} />
              ) : null}
            </CardFoot>
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 28 },
  tocNav: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: colors.rule,
    backgroundColor: colors.white,
  },
  identity: {
    padding: 24,
    backgroundColor: colors.paper,
    gap: 18,
  },
  identityRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.paper, fontFamily: fonts.bold, fontSize: 22 },
  avatarDot: {
    position: "absolute",
    right: 2,
    bottom: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.paper,
  },
  signedIn: {
    fontSize: 10,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: colors.stamp,
    fontFamily: fonts.semibold,
  },
  identityName: { marginTop: 4, fontSize: 20, fontFamily: fonts.bold, color: colors.ink, letterSpacing: -0.4 },
  identityEmail: { marginTop: 4, fontSize: 13, color: colors.muted, fontFamily: fonts.regular },
  identityMeta: { marginTop: 4, fontSize: 12, color: colors.inactive, fontFamily: fonts.regular },
  identityActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1 },
  pillOn: { backgroundColor: "rgba(31,77,58,0.1)", borderColor: "rgba(31,77,58,0.15)" },
  pillOff: { backgroundColor: "rgba(26,23,20,0.04)", borderColor: colors.rule },
  pillText: { fontSize: 10, fontFamily: fonts.semibold, letterSpacing: 1.2, textTransform: "uppercase" },
  pillOnText: { color: colors.forest },
  pillOffText: { color: colors.inactive },
  signOut: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.white,
  },
  signOutText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.ink },
  label: { fontSize: 11, color: colors.inactive, letterSpacing: 2, textTransform: "uppercase", fontFamily: fonts.semibold },
  hintRow: { marginTop: 8, flexDirection: "row", justifyContent: "space-between", gap: 12 },
  hint: { color: colors.inactive, fontSize: 12, lineHeight: 18, fontFamily: fonts.regular },
  hintWarn: { color: colors.stamp, fontFamily: fonts.semibold },
  hintOk: { color: colors.forest },
  success: { marginTop: 12, color: colors.forest, fontSize: 13, lineHeight: 18, fontFamily: fonts.medium },
  warn: { marginTop: 8, color: colors.stamp, fontSize: 12, lineHeight: 18, fontFamily: fonts.regular },
  meter: { marginTop: 12, flexDirection: "row", gap: 6 },
  meterSeg: { flex: 1, height: 6, borderRadius: 99, backgroundColor: "rgba(26,23,20,0.1)" },
  banner: { borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 14 },
  bannerOn: { backgroundColor: "rgba(31,77,58,0.06)", borderColor: "rgba(31,77,58,0.18)" },
  bannerOff: { backgroundColor: colors.paper, borderColor: colors.rule },
  bannerText: { fontSize: 13, lineHeight: 19, color: colors.muted, fontFamily: fonts.regular },
  model: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: colors.white,
  },
  modelOn: { borderColor: colors.ink, backgroundColor: colors.paper },
  modelLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  modelNote: { marginTop: 4, fontSize: 12, lineHeight: 17, color: colors.inactive, fontFamily: fonts.regular },
  modelEmpty: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.rule, marginTop: 2 },
});
