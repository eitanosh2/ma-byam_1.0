import { useEffect } from "react";
import { Animated, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pressable } from "@/components/ui/pressable";
import { S, go, notify, useApp, useT } from "@/lib/app";
import { openUrl } from "@/lib/detail";
import { LINKS } from "@/lib/tasks";
import { useCol } from "@/lib/home";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useSheetPresence } from "@/components/ui/motion";

// Asking for help is private: every button here is noTrack, so nobody can see on the dashboard who pressed it.

/** Where the bar shows: the pages one lands on, not the ones with a keyboard or a map. */
const PAGES = new Set(["home", "archive", "favorites", "social", "profile", "settings", "notifications", "rights", "contact"]);
export const showsHelpBar = () => PAGES.has(S.screen);
export const HELP_BAR_H = 40;

/** The fixed strip above the bottom bar. */
export function HelpBar() {
  const t = useT(); const pal = useCol();
  return (
    <Pressable noTrack accessibilityRole="button" onPress={() => { S.helpOpen = true; notify(); }}
      className="flex-row items-center justify-center gap-2 px-4 active:opacity-80" style={{ minHeight: HELP_BAR_H, backgroundColor: pal["accent-wash"] }}>
      <Icon name="heart" size={16} color={pal.accent} strokeWidth={2.2} />
      <Text weight="700" size={13.5} style={{ color: pal.accent }}>{t.helpBar}</Text>
    </Pressable>
  );
}

export function closeHelp() { S.helpOpen = false; notify(); }

function Card({ icon, title, sub, children }: { icon: string; title: string; sub: string; children: React.ReactNode }) {
  const pal = useCol();
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row items-start gap-3">
        <View className="size-10 items-center justify-center rounded-full bg-accent"><Icon name={icon} size={20} color={pal.accent} /></View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text display weight="700" size={17}>{title}</Text>
          <Text size={13} className="text-ink-soft">{sub}</Text>
        </View>
      </View>
      {children}
    </View>
  );
}

/** Emotional support, violence at home, and what to do right now. */
export default function HelpSheet() {
  useApp();
  const t = useT(); const pal = useCol(); const insets = useSafeAreaInsets();
  const open = S.helpOpen;
  const { id: shown, style } = useSheetPresence(open ? "help" : null);
  useEffect(() => {
    if (!open || Platform.OS !== "web" || typeof document === "undefined") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { closeHelp(); e.stopImmediatePropagation(); } };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open]);
  if (!shown) return null;
  const rights = () => { S.helpOpen = false; if (S.screen === "rights") notify(); else go("rights"); };
  return (
    <Animated.View accessibilityViewIsModal pointerEvents={open ? "auto" : "none"} style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, zIndex: 240, elevation: 240 }, style]}>
      <Pressable noTrack accessibilityRole="button" accessibilityLabel={t.mapClose} onPress={closeHelp} style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, backgroundColor: "rgba(0,0,0,0.45)" }} />
      <View className="mt-auto rounded-t-[28px] bg-background pt-4" style={{ maxHeight: "90%" }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 18 + insets.bottom, gap: 14 }}>
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1 gap-0.5">
              <Text display weight="800" size={20}>{t.helpTitle}</Text>
              <Text size={13} className="text-ink-soft">{t.helpSub}</Text>
            </View>
            <Pressable noTrack accessibilityRole="button" accessibilityLabel={t.mapClose} onPress={closeHelp} hitSlop={8} className="size-9 items-center justify-center rounded-full border border-border">
              <Icon name="x" size={17} color={pal.ink} strokeWidth={2.1} />
            </Pressable>
          </View>
          <Card icon="heart" title={t.helpEmo} sub={t.helpEmoSub}>
            <Button noTrack label={t.helpEmo} onPress={() => openUrl(LINKS.emotional)} />
          </Card>
          <Card icon="lock" title={t.helpFam} sub={t.helpFamSub}>
            <View className="flex-row flex-wrap gap-2">
              <Button noTrack className="flex-1" label={t.helpCall118} onPress={() => openUrl(LINKS.welfareCall)} />
              <Button noTrack variant="outline" className="flex-1" label={t.helpSms118} onPress={() => openUrl(LINKS.welfareSms)} />
            </View>
            <Button noTrack variant="ghost" size="sm" labelClassName="text-primary underline" label={t.helpFamGuide} onPress={() => openUrl(LINKS.familyGuide)} />
          </Card>
          <View className="gap-2.5 rounded-2xl bg-accent p-4">
            <Text weight="700" size={14}>{t.helpNow}</Text>
            <View className="flex-row gap-2">
              <Button noTrack size="sm" variant="outline" className="flex-1" label={t.helpCall100} onPress={() => openUrl(LINKS.police)} />
              <Button noTrack size="sm" variant="outline" className="flex-1" label={t.helpCall105} onPress={() => openUrl(LINKS.online)} />
            </View>
          </View>
          <Button noTrack variant="ghost" labelClassName="text-primary" label={t.rtMore} onPress={rights} />
        </ScrollView>
      </View>
    </Animated.View>
  );
}
