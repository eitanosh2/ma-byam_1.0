import { useEffect, useState } from "react";
import { Animated, BackHandler, Linking, Platform, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useApp, useT, notify, showNotice } from "@/lib/app";
import { copyText } from "@/lib/share";
import { useCol } from "@/lib/home";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { useSheetPresence } from "@/components/ui/motion";

const close = () => { S.shareOut = null; notify(); };
const enc = encodeURIComponent;

/**
 * Sharing outside the app where the browser has no share menu of its own (2026-12-20): most computers, and
 * browsers that don't support it. Phones open their own menu instead (lib/detail.ts shareUrl), which lists every
 * app that accepts a share. Each choice opens that service's own "share this" page with the text and link ready.
 */
export default function ShareOutSheet() {
  useApp();
  const t: any = useT(); const pal = useCol();
  const insets = useSafeAreaInsets();
  const data = S.shareOut;
  const { id: shown, style } = useSheetPresence(data ? data.url : null);
  const [last, setLast] = useState(data);
  if (data && data !== last) setLast(data);

  useEffect(() => {
    if (!data) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { close(); return true; });
    let onKey: any;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); e.stopImmediatePropagation(); } };
      document.addEventListener("keydown", onKey, true);
    }
    return () => { sub.remove(); if (onKey) document.removeEventListener("keydown", onKey, true); };
  }, [data]);

  const d = data || last;
  if (!shown || !d) return null;
  const both = d.message + "\n" + d.url;
  const open = (url: string) => { Linking.openURL(url).catch(() => {}); close(); };
  const apps: { key: string; label: string; icon: string; go: () => void }[] = [
    { key: "whatsapp", label: "WhatsApp", icon: "send", go: () => open("https://wa.me/?text=" + enc(both)) },
    { key: "telegram", label: "Telegram", icon: "send", go: () => open("https://t.me/share/url?url=" + enc(d.url) + "&text=" + enc(d.message)) },
    { key: "facebook", label: "Facebook", icon: "globe", go: () => open("https://www.facebook.com/sharer/sharer.php?u=" + enc(d.url)) },
    { key: "x", label: "X", icon: "globe", go: () => open("https://x.com/intent/post?text=" + enc(d.message) + "&url=" + enc(d.url)) },
    { key: "mail", label: t.shareOutMail, icon: "users", go: () => open("mailto:?subject=" + enc(d.title) + "&body=" + enc(both)) },
    { key: "sms", label: t.shareOutSms, icon: "bell", go: () => open("sms:?&body=" + enc(both)) },
    { key: "copy", label: t.shareOutCopy, icon: "tag", go: async () => { if (await copyText(d.url)) showNotice({ title: t.shareOutCopied }); close(); } },
  ];

  // above the activity page (100) and the send sheet (150); below the activity map (200) and popups
  return (
    <Animated.View accessibilityViewIsModal pointerEvents={data ? "auto" : "none"} style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, zIndex: 160, elevation: 160 }, style]}>
      <Pressable trackFrom="ShareOutSheet" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="backdrop" noTrack onPress={close}
        style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, backgroundColor: "rgba(0,0,0,0.45)" }} />
      <View className="mt-auto rounded-t-[28px] bg-card px-4 pt-3" style={{ paddingBottom: 14 + insets.bottom }}>
        <View className="mb-2 h-1 w-10 self-center rounded-full bg-border" />
        <View className="flex-row items-center gap-3 pb-3">
          <View className="min-w-0 flex-1">
            <Text display weight="800" size={18}>{t.shareOutTitle}</Text>
            <Text size={13} numberOfLines={1} className="text-ink-soft">{d.title}</Text>
          </View>
          <Pressable trackFrom="ShareOutSheet" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="close" onPress={close} hitSlop={8}
            className="size-9 items-center justify-center rounded-full border border-border">
            <Icon name="x" size={17} color={pal.ink} strokeWidth={2.1} />
          </Pressable>
        </View>
        <View className="flex-row flex-wrap" style={{ rowGap: 14 }}>
          {apps.map(app => (
            <Pressable trackFrom="ShareOutSheet" key={app.key} accessibilityRole="button" accessibilityLabel={app.label} trackAs={app.key} onPress={app.go}
              className="items-center gap-1.5 active:opacity-70" style={{ width: "25%" }}>
              <View className="size-14 items-center justify-center rounded-full bg-secondary">
                <Icon name={app.icon as any} size={22} color={pal.ink} strokeWidth={1.9} />
              </View>
              <Text size={12.5} weight="600" numberOfLines={1}>{app.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Animated.View>
  );
}
