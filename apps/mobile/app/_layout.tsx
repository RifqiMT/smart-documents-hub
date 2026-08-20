import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from "@expo-google-fonts/manrope";
import { colors, fonts } from "../lib/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  useEffect(() => {
    if (!loaded) return;
    const text = Text as typeof Text & { defaultProps?: { style?: object } };
    text.defaultProps = text.defaultProps || {};
    text.defaultProps.style = { fontFamily: fonts.regular };
    void SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="document/[id]"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: colors.rail },
            headerTintColor: colors.paper,
            headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 17 },
            headerShadowVisible: false,
          }}
        />
      </Stack>
    </>
  );
}
