import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, back, useT } from "@/lib/app";
import { notifications, openNotif, markAllRead, clearNotifs, externalState, enableExternal, type Notif, type NotifKind } from "@/lib/notifs";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { ScreenTitle } from "@/components/ui/headings";
import { registerPush } from "@/lib/push";
import { LANG_DIR } from "@/lib/strings";

const ICON: Record<NotifKind, string> = {
  activities: "sparkle", recommended: "heart", crewInvite: "users", crewPoll: "users", crewMeet: "pin", crewGo: "pin", crewRate: "star",
  followRequest: "user", followNew: "user", followApproved: "check",
  chatMessage: "send", quizReminder: "clipboard", crewReminder: "clock", suggestion: "sparkle",
};
const ago = (at: number) => {
  const m = Math.floor((Date.now() - at) / 60000);
  if (m < 1) return "עכשיו"; if (m < 60) return `לפני ${m} דק׳`;
  const h = Math.floor(m / 60); if (h < 24) return `לפני ${h} שע׳`;
  return `לפני ${Math.floor(h / 24)} ימים`;
};

export default function NotificationsScreen() {
  useT(); const pal = usePal();
  const list = notifications();
  const unread = list.filter(n => !n.read).length;
  const rtl = LANG_DIR[S.lang] === "rtl";
  const ext = externalState();
  return (
    <View className="gap-4">
      <Pressable trackFrom="Notifications" accessibilityRole="button" trackAs="back" onPress={() => back("home")} className="self-start py-1">
        <Text display weight="700" size={14} className="text-ink-soft">{(rtl ? "› " : "‹ ") + "חזרה"}</Text>
      </Pressable>
      <ScreenTitle sub={unread ? `${unread} שלא נקראו` : "הכול נקרא"}>התראות</ScreenTitle>
      <View className="flex-row gap-2.5">
        {unread > 0 ? <Pressable trackFrom="Notifications" accessibilityRole="button" trackAs="mark_all_read" onPress={markAllRead} className="rounded-xl bg-accent px-3.5 py-2 active:opacity-70"><Text weight="700" size={13} className="text-accent-ink">סימון הכול כנקרא</Text></Pressable> : null}
        {list.length > 0 ? <Pressable trackFrom="Notifications" accessibilityRole="button" trackAs="clear" onPress={clearNotifs} className="rounded-xl bg-chip px-3.5 py-2 active:opacity-70"><Text weight="700" size={13} className="text-ink-soft">ניקוי</Text></Pressable> : null}
      </View>
      {ext === "default" ? (
        <Pressable trackFrom="Notifications" accessibilityRole="button" trackAs="enable_push" onPress={() => { enableExternal(); registerPush(); }} className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3.5 active:opacity-80">
          <Icon name="bell" size={20} color={pal.accent} />
          <View className="min-w-0 flex-1"><Text weight="700" size={14} className="text-ink">להפעיל התראות גם מחוץ לאפליקציה?</Text><Text size={12} className="text-ink-soft">נשלח התראה כשמשהו חדש קורה והאפליקציה ברקע.</Text></View>
        </Pressable>
      ) : ext === "denied" ? <Text size={12} className="text-ink-faint">התראות חיצוניות חסומות בדפדפן. אפשר להפעיל אותן בהגדרות האתר.</Text> : null}
      {list.length === 0 ? (
        <View className="items-center gap-2 py-12"><Icon name="bell" size={34} color={pal["ink-faint"]} /><Text size={15} className="text-ink-soft">אין התראות עדיין</Text></View>
      ) : list.map((n: Notif) => (
        <Pressable trackFrom="Notifications" key={n.id} accessibilityRole="button" trackAs="open_notification" onPress={() => openNotif(n)} className="flex-row items-center gap-3 rounded-2xl border p-3.5 active:opacity-80"
          style={{ borderColor: n.read ? pal.line : pal.accent, backgroundColor: n.read ? undefined : pal["accent-wash"] }}>
          <View className="size-10 items-center justify-center rounded-full bg-chip"><Icon name={ICON[n.kind]} size={19} color={pal.accent} /></View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text weight={n.read ? "600" : "800"} size={14} className="text-ink">{n.title}</Text>
            {n.body ? <Text size={12.5} className="text-ink-soft" numberOfLines={2}>{n.body}</Text> : null}
            <Text size={11} className="text-ink-faint">{ago(n.at)}</Text>
          </View>
          {!n.read ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#E5352B" }} /> : null}
        </Pressable>
      ))}
    </View>
  );
}
