import { useEffect, useState } from "react";
import { Animated, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pressable } from "@/components/ui/pressable";
import { S, useApp, useT } from "@/lib/app";
import { bidiIsolate } from "@/lib/format";
import { confirmAsync } from "@/lib/detail";
import { blockUser, closeSafety, isBlocked, openSafety, REASONS, sendReport, type SafetyTarget } from "@/lib/safety";
import { useCol } from "@/lib/home";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { useSheetPresence } from "@/components/ui/motion";

/** The small flag beside something another person wrote: opens the report and block sheet. */
export function FlagButton({ target, size = 14 }: { target: SafetyTarget; size?: number }) {
  const t = useT(); const pal = useCol();
  if (!S.currentUserId || S.isGuest) return null;
  return (
    <Pressable trackFrom="SafetySheet" accessibilityRole="button" accessibilityLabel={t.sfMenu} trackAs={"report_open_" + target.kind} onPress={() => openSafety(target)} hitSlop={10}
      className="items-center justify-center active:opacity-60">
      <Icon name="flag" size={size} color={pal["ink-faint"]} strokeWidth={2} />
    </Pressable>
  );
}

/** Report something, or block whoever wrote it. */
export default function SafetySheet() {
  useApp();
  const t = useT(); const pal = useCol(); const insets = useSafeAreaInsets();
  const data = S.safety;
  const { id: shown, style } = useSheetPresence(data ? data.kind + data.ref : null);
  const [last, setLast] = useState(data);
  if (data && data !== last) setLast(data);
  const [reason, setReason] = useState(""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) { setReason(""); setNote(""); setBusy(false); } }, [data]);
  useEffect(() => {
    if (!data || Platform.OS !== "web" || typeof document === "undefined") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { closeSafety(); e.stopImmediatePropagation(); } };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [data]);
  const d = data || last;
  if (!shown || !d) return null;
  const name = d.name ? bidiIsolate(d.name) : "";
  const send = async () => { setBusy(true); if (await sendReport(d, reason, note.trim())) closeSafety(); else setBusy(false); };
  const block = async () => {
    if (!d.userId || !(await confirmAsync(t.sfBlockAsk(name) + "\n" + t.sfBlockHint, t.sfBlock, t.cancel))) return;
    setBusy(true); if (await blockUser(d.userId)) closeSafety(); else setBusy(false);
  };
  return (
    <Animated.View accessibilityViewIsModal pointerEvents={data ? "auto" : "none"} style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, zIndex: 250, elevation: 250 }, style]}>
      <Pressable trackFrom="SafetySheet" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="backdrop" noTrack onPress={closeSafety}
        style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, backgroundColor: "rgba(0,0,0,0.45)" }} />
      <View className="mt-auto rounded-t-[28px] bg-card pt-3" style={{ maxHeight: "88%" }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16 + insets.bottom, gap: 14 }}>
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1">
              <Text display weight="800" size={19}>{t.sfTitle}</Text>
              {name ? <Text size={13} numberOfLines={1} className="text-ink-soft">{t.sfAbout(name)}</Text> : null}
            </View>
            <Pressable trackFrom="SafetySheet" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="close" onPress={closeSafety} hitSlop={8} className="size-9 items-center justify-center rounded-full border border-border">
              <Icon name="x" size={17} color={pal.ink} strokeWidth={2.1} />
            </Pressable>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {REASONS.map(r => (
              <Pressable trackFrom="SafetySheet" key={r} accessibilityRole="radio" accessibilityState={{ checked: reason === r }} trackAs={"reason_" + r} noTrack onPress={() => setReason(r)}
                className={"min-h-11 justify-center rounded-full border px-4 " + (reason === r ? "border-primary bg-primary" : "border-input bg-card")}>
                <Text weight="700" size={14} className={reason === r ? "text-primary-foreground" : undefined}>{t.sfReasons[r]}</Text>
              </Pressable>))}
          </View>
          <Input value={note} onChangeText={setNote} maxLength={300} placeholder={t.sfNote} accessibilityLabel={t.sfNote} className="min-h-11" />
          <Button trackFrom="SafetySheet" trackAs="report_send" label={t.sfSend} disabled={!reason || busy} onPress={send} />
          <Text size={12.5} className="text-ink-soft">{t.sfPrivate}</Text>
          <View className="rounded-xl bg-accent p-3"><Text size={13} weight="600">{t.sfHelp}</Text></View>
          {d.userId && !isBlocked(d.userId) ? (
            <View className="gap-2 border-t border-border pt-4">
              <Button trackFrom="SafetySheet" trackAs="block" variant="outline" className="border-destructive" labelClassName="text-destructive" label={t.sfBlock} disabled={busy} onPress={block} />
              <Text size={12.5} className="text-ink-soft">{t.sfBlockHint}</Text>
            </View>) : null}
        </ScrollView>
      </View>
    </Animated.View>
  );
}
