import "../global.css";
import { useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PortalHost } from "@rn-primitives/portal";
import { Slot } from "expo-router";
import { useFonts } from "expo-font";
import { Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold } from "@expo-google-fonts/rubik";
import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold } from "@expo-google-fonts/fredoka";
import { Assistant_400Regular, Assistant_600SemiBold, Assistant_700Bold } from "@expo-google-fonts/assistant";
import { NotoSansArabic_400Regular, NotoSansArabic_700Bold } from "@expo-google-fonts/noto-sans-arabic";
import { useColorScheme } from "nativewind";
import { boot, useApp } from "@/lib/app";
import { LANG_DIR } from "@/lib/strings";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold,Assistant_400Regular, Assistant_600SemiBold, Assistant_700Bold, NotoSansArabic_400Regular, NotoSansArabic_700Bold });
  const S = useApp();
  const { colorScheme } = useColorScheme();
  const [started, setStarted] = useState(false);
  useEffect(() => { boot().finally(() => setStarted(true)); }, []);
  if (!fontsLoaded || !started) return <View className="flex-1 items-center justify-center bg-background"><ActivityIndicator /></View>;
  // direction on the root: Yoga flips rows and start/end for the whole tree, so a language switch needs no reload.
  return (
    <SafeAreaProvider>
      <View className="flex-1 bg-background" style={{ direction: LANG_DIR[S.lang] }}>
        <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
        <Slot />
        <PortalHost />
      </View>
    </SafeAreaProvider>
  );
}
