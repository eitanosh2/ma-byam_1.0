import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, back, useT } from "@/lib/app";
import { notifications, openNotif, markAllRead, clearNotifs, textOf, type Notif } from "@/lib/notifs";
import { NOTIF_TEXTS } from "@/lib/notifTexts";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { ScreenTitle } from "@/components/ui/headings";
import { PushCard } from "@/components/notifs/NotifParts";
import { LANG_DIR } from "@/lib/strings";

const ago = (at: number, t: any) => {
  const m = Math.floor((Date.now() - at) / 60000);
  if (m < 1) return t.ntNow; if (m < 60) return t.ntMin(m);
  const h = Math.floor(m / 60); if (h < 24) return t.ntHour(h);
  return t.ntDay(Math.floor(h / 24));
};

export default function NotificationsScreen() {
  const t: any = useT(); const pal = usePal();
  const list = notifications();
  const unread = list.filter(n => !n.read).length;
  const rtl = LANG_DIR[S.lang] === "rtl";
  return (
    <View className="gap-4">
      <Pressable trackFrom="Notifications" accessibilityRole="button" trackAs="back" onPress={() => back("home")} className="self-start py-1">
        <Text display weight="700" size={14} className="text-ink-soft">{(rtl ? "› " : "‹ ") + t.ntBack}</Text>
      </Pressable>
      <ScreenTitle sub={unread ? t.ntUnread(unread) : t.ntAllRead}>{t.ntTitle}</ScreenTitle>
      <View className="flex-row gap-2.5">
        {unread > 0 ? <Pressable trackFrom="Notifications" accessibilityRole="button" trackAs="mark_all_read" onPress={markAllRead} className="rounded-xl bg-accent px-3.5 py-2 active:opacity-70"><Text weight="700" size={13} className="text-primary">{t.ntMarkAll}</Text></Pressable> : null}
        {list.length > 0 ? <Pressable trackFrom="Notifications" accessibilityRole="button" trackAs="clear" onPress={clearNotifs} className="rounded-xl bg-chip px-3.5 py-2 active:opacity-70"><Text weight="700" size={13} className="text-ink-soft">{t.ntClear}</Text></Pressable> : null}
      </View>
      <PushCard always />
      {list.length === 0 ? (
        <View className="items-center gap-2 py-12"><Icon name="bell" size={34} color={pal["ink-faint"]} /><Text size={15} className="text-ink-soft">{t.ntEmpty}</Text></View>
      ) : list.map((n: Notif) => { const { title, body } = textOf(n); return (
        <Pressable trackFrom="Notifications" key={n.id} accessibilityRole="button" trackAs="open_notification" onPress={() => openNotif(n)} className="flex-row items-center gap-3 rounded-2xl border p-3.5 active:opacity-80"
          style={{ borderColor: n.read ? pal.line : pal.accent, backgroundColor: n.read ? undefined : pal["accent-wash"] }}>
          <View className="size-10 items-center justify-center rounded-full bg-chip"><Icon name={(NOTIF_TEXTS as any)[n.kind]?.icon || "bell"} size={19} color={pal.accent} /></View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text weight={n.read ? "600" : "800"} size={14} className="text-ink">{title}</Text>
            {body ? <Text size={12.5} className="text-ink-soft" numberOfLines={2}>{body}</Text> : null}
            <Text size={11} className="text-ink-faint">{ago(n.at, t)}</Text>
          </View>
          {!n.read ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#E5352B" }} /> : null}
        </Pressable>
      ); })}
    </View>
  );
}
