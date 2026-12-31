import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, canMarkGoing, canMarkWent, goRoot, hasWent, isGoing, toggleGoing, toggleWent } from "@/lib/app";
import { displayNameOf, bidiIsolate } from "@/lib/format";
import { useColors } from "@/lib/detail";
import { UserRowAvatars } from "@/components/detail/friends";
import { BoldMarkup } from "@/components/activity/FriendsMeta";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { buddyMatches, canBuddy, isBuddy, toggleBuddy } from "@/lib/tasks";
import { startChat } from "@/lib/chats";
import { closeDetail, go } from "@/lib/app";

function Mark({ on, icon, label, trackAs, onPress }: { on: boolean; icon: string; label: string; trackAs: string; onPress: () => void }) {
  const pal = useColors();
  return (
    <Pressable trackFrom="Attendance" accessibilityRole="button" accessibilityState={{ selected: on }} trackAs={trackAs} onPress={onPress}
      className="min-h-11 flex-row items-center gap-2 self-start rounded-full px-4 py-2.5 active:opacity-80"
      style={{ backgroundColor: on ? pal.forest : "transparent", borderWidth: 1.5, borderColor: pal.forest }}>
      <Icon name={on ? "check" : icon} size={16} color={on ? "#FFFFFF" : pal.forest} strokeWidth={2.2} />
      <Text weight="700" size={14} style={{ color: on ? "#FFFFFF" : pal.forest }}>{label}</Text>
    </Pressable>
  );
}

/** "I'm going" and, once it has met, "I was there": marks people make themselves, seen only by friends, and which friends made them. */
export function Attendance({ a, onOpen }: { a: any; onOpen: (userId: string) => void }) {
  const t = useT();
  const going = canMarkGoing(a), went = canMarkWent(a), on = !!a.id && isGoing(a.id);
  const f = S.friendMarks.get(a.id);
  if (!going && !went && !on && !f) return null;
  const buddy = (going || on || isBuddy(a.id)) && canBuddy(), wants = isBuddy(a.id);
  const line = (users: any[], text: (n: string[], total: number) => string) => users.length ? (
    <View className="flex-row items-center gap-3">
      <UserRowAvatars users={users.slice(0, 4)} onOpen={onOpen} />
      <BoldMarkup size={13.5} html={text(users.slice(0, 2).map(u => bidiIsolate(displayNameOf(u) || "?")), users.length)} />
    </View>) : null;
  return (
    <View className="gap-3.5 border-b border-border py-6">
      {line(f?.going || [], t.goingLine)}
      {line(f?.went || [], t.wentLine)}
      {going || went || on ? (
        <View className="flex-row flex-wrap gap-2.5">
          {going || on ? <Mark on={on} icon="heart" label={on ? t.goYes : t.goAsk} trackAs={on ? "going_off" : "going"} onPress={() => (S.isGuest ? goRoot("favorites") : toggleGoing(a.id))} /> : null}
          {buddy ? <Mark on={wants} icon="users" label={wants ? t.buOn : t.buAsk} trackAs={wants ? "buddy_off" : "buddy"} onPress={() => (S.isGuest ? goRoot("social") : toggleBuddy(a.id))} /> : null}
          {went ? <Mark on={hasWent(a.id)} icon="pin" label={hasWent(a.id) ? t.wentYes : t.wentAsk} trackAs="went" onPress={() => toggleWent(a.id)} /> : null}
        </View>) : null}
      {going || went || on ? <Text size={12.5} className="text-ink-soft">{t.goHint}{buddy ? " " + t.buHint : ""}</Text> : null}
      {buddyMatches(a.id).map(u => (
        <View key={u.id} className="flex-row items-center gap-3 rounded-xl bg-accent px-3.5 py-3">
          <UserRowAvatars users={[u]} onOpen={onOpen} />
          <Text weight="700" size={14} className="min-w-0 flex-1">{t.buMatch(bidiIsolate(displayNameOf(u) || "?"))}</Text>
          <Pressable trackFrom="Attendance" accessibilityRole="button" trackAs="buddy_chat" onPress={() => { const c = startChat([u]); closeDetail(); go("chat", { chatId: c.id }); }} hitSlop={6}
            className="rounded-full bg-primary px-4 py-2 active:opacity-80"><Text weight="700" size={13} className="text-primary-foreground">{t.buChat}</Text></Pressable>
        </View>))}
    </View>
  );
}
