import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, go, useT } from "@/lib/app";
import { unreadCount } from "@/lib/notifs";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";

/** The bell: opens the inbox; a small red circle shows how many notifications are still unread. Accounts only. */
export function NotifBell() {
  const pal = usePal(); const t: any = useT();
  if (S.isGuest || !S.currentUserId) return null;
  const n = unreadCount();
  return (
    <Pressable trackFrom="NotifBell" accessibilityRole="button" accessibilityLabel={n ? `${t.ntTitle}, ${t.ntUnread(n)}` : t.ntTitle} trackAs="notifications" onPress={() => go("notifications")} hitSlop={6}
      className="size-11 items-center justify-center rounded-full bg-card active:opacity-70" style={{ borderWidth: 1, borderColor: pal.line }}>
      <Icon name="bell" size={22} color={pal.ink} />
      {n > 0 ? (
        <View style={{ position: "absolute", top: -3, end: -3, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: "#E5352B", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: pal["accent-ink"] === "#fff" ? "#fff" : "#fff" }}>
          <Text weight="800" size={11} style={{ color: "#fff" }}>{n > 99 ? "99+" : n}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
