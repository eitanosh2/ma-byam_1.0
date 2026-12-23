import { useState } from "react";
import { Linking, Platform, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useT } from "@/lib/app";
import { store } from "@/lib/storage";
import { askPush, pushState } from "@/lib/push";
import { isMuted, toggleMute } from "@/lib/notifPrefs";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

const LATER = "mb_notif_ask_later";
/**
 * Offers notifications while the app is closed. The system's own question comes only after "turn on": an iPhone asks once in its life.
 * In a chat or a crew "not now" hides it for two weeks; the inbox (`always`) keeps it, and says why when it cannot be turned on.
 */
export function PushCard({ always }: { always?: boolean }) {
  const t: any = useT(); const pal = usePal();
  const [gone, setGone] = useState(false);
  const st = pushState();
  if (st === "granted" || gone) return null;
  if (st !== "default") {
    if (!always) return null;
    return (
      <View className="gap-2">
        <Text size={12.5} className="text-ink-soft">{st === "denied" ? t.ntDenied : st === "install" ? t.ntInstall : t.ntUnsupported}</Text>
        {st === "denied" && Platform.OS !== "web" ? <Button trackFrom="NotifParts" size="sm" variant="outline" className="self-start" label={t.ntOpenSettings} trackAs="push_settings" onPress={() => Linking.openSettings()} /> : null}
      </View>
    );
  }
  if (!always && Date.now() - Number(store.getItem(LATER) || 0) < 14 * 86_400_000) return null;
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-3.5">
      <View className="flex-row items-center gap-3">
        <Icon name="bell" size={20} color={pal.accent} />
        <View className="min-w-0 flex-1"><Text weight="700" size={14}>{t.ntAskTitle}</Text><Text size={12.5} className="text-ink-soft">{t.ntAskBody}</Text></View>
      </View>
      <View className="flex-row gap-2">
        <Button trackFrom="NotifParts" size="sm" className="flex-1" label={t.ntAskYes} trackAs="enable_push" onPress={askPush} />
        {always ? null : <Button trackFrom="NotifParts" size="sm" variant="outline" className="flex-1" label={t.ntAskNo} trackAs="push_later" onPress={() => { store.setItem(LATER, String(Date.now())); setGone(true); }} />}
      </View>
    </View>
  );
}

/** Mutes one crew or chat: no banners, no pushes and nothing on the bell. */
export function MuteButton({ room }: { room: string }) {
  const t: any = useT(); const pal = usePal();
  const on = isMuted(room);
  return (
    <Pressable trackFrom="NotifParts" accessibilityRole="switch" aria-checked={on} accessibilityState={{ checked: on }} accessibilityLabel={on ? t.ntUnmute : t.ntMute} trackAs={on ? "unmute" : "mute"} onPress={() => toggleMute(room)} hitSlop={6}
      className={"size-9 items-center justify-center rounded-full border border-border active:opacity-70 " + (on ? "bg-accent" : "")}>
      <Icon name={on ? "bellOff" : "bell"} size={17} color={on ? pal.accent : pal.ink} />
    </Pressable>
  );
}

/** An on/off switch in the app's colours. */
export function Toggle({ on, onChange, label, trackAs }: { on: boolean; onChange: (v: boolean) => void; label: string; trackAs: string }) {
  const pal = usePal();
  return (
    <Pressable trackFrom="NotifParts" accessibilityRole="switch" accessibilityLabel={label} aria-checked={on} accessibilityState={{ checked: on }} trackAs={`${trackAs}_${on ? "off" : "on"}`} onPress={() => onChange(!on)} hitSlop={8}
      style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: on ? pal.accent : pal.line, alignItems: on ? "flex-end" : "flex-start" }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: "#fff" }} />
    </Pressable>
  );
}
