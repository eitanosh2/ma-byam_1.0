import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, L, useApp, back, isRtl } from "@/lib/app";
import { chatById, chatTitle, others, sendMessage } from "@/lib/chats";
import { meId } from "@/lib/crews";
import { openProfile } from "@/lib/social";
import { asUser, CrewPic, Hint } from "@/components/crews/CrewParts";
import { UserAvatar } from "@/components/social/UserAvatar";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { EmptyState } from "@/components/ui/empty-state";
import { MuteButton, PushCard } from "@/components/notifs/NotifParts";
import { isMuted } from "@/lib/notifPrefs";
import { ActivityMini } from "@/components/activity/ActivityMini";
import { activityById } from "@/lib/app";

/** A personal chat: one friend, or a few. Only the people in it see it. */
export default function ChatScreen() {
  useApp(); const pal = usePal();
  const c = chatById(S.params.chatId);
  const [text, setText] = useState("");
  const back_ = (
    <Pressable trackFrom="Chat" accessibilityRole="button" trackAs="back" onPress={() => back("social")} className="flex-row items-center gap-1 self-start rounded-full py-1.5 pe-2 active:opacity-70">
      <Icon name={isRtl() ? "chevronBack" : "chevron"} color={pal.ink} /><Text weight="700">חברתי</Text>
    </Pressable>
  );
  if (!c) return back_;
  const o = others(c);
  const byId = Object.fromEntries(c.members.map(m => [m.id, m]));
  const send = () => { sendMessage(c, text); setText(""); };
  const time = (at: number) => new Date(at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between">{back_}<MuteButton room={c.id} /></View>
      {o.length === 1 ? (
        // one-to-one: the picture and name are the way to their profile (back returns here)
        <Pressable trackFrom="Chat" accessibilityRole="button" accessibilityLabel={"לפרופיל של " + o[0].name} trackAs="header_profile" onPress={() => openProfile(o[0].id)}
          className="flex-row items-center gap-3 self-start active:opacity-70">
          <UserAvatar u={asUser(o[0])} size={52} />
          <Text display weight="800" size={22} numberOfLines={2} className="shrink">{chatTitle(c)}</Text>
        </Pressable>
      ) : (
        <View className="flex-row items-center gap-3">
          <CrewPic size={52} />
          <View className="flex-1">
            <Text display weight="800" size={22} numberOfLines={2}>{chatTitle(c)}</Text>
            <Text size={13} className="text-ink-soft">{c.members.length} משתתפים</Text>
          </View>
        </View>
      )}
      <Hint icon="lock">רק מי שבצ׳אט הזה רואה אותו.</Hint>
      {isMuted(c.id) ? <Hint icon="bellOff">{L().ntMuted}</Hint> : c.messages.length ? <PushCard /> : null}
      <View className="min-h-[200px] gap-2.5 rounded-2xl bg-accent p-3">
        {!c.messages.length ? <EmptyState scene="chatEmpty" height={90} title="שוברים את הקרח?" body="ההודעה הראשונה תמיד הכי כיפית." /> : null}
        {c.messages.map((m, i) => {
          const mine = m.from === meId();
          const who = byId[m.from] || { id: m.from, name: "?", username: "", avatar_url: null };
          return (
            <View key={m.id || i} className={"flex-row items-end gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {mine ? null : (
                <Pressable trackFrom="Chat" accessibilityRole="button" accessibilityLabel={"לפרופיל של " + who.name} trackAs="sender_profile" onPress={() => openProfile(who.id)} className="active:opacity-70">
                  <UserAvatar u={asUser(who)} size={26} />
                </Pressable>
              )}
              <View className={"max-w-[82%] gap-1 rounded-2xl px-3 py-2 " + (mine ? "bg-primary" : "border border-border bg-card")}>
                {mine || o.length < 2 ? null : <Text size={12} weight="700" className="text-ink-soft">{who.name}</Text>}
                {m.activityId && activityById(m.activityId) ? <View style={{ minWidth: 220 }}><ActivityMini a={activityById(m.activityId)} /></View> : null}
                {m.text ? <Text className={mine ? "text-primary-foreground" : undefined}>{m.text}</Text> : null}
                <Text size={11} className={mine ? "text-primary-foreground opacity-80" : "text-ink-faint"}>{time(m.at)}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <View className="flex-row items-center gap-2">
        <Input value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" maxLength={300} placeholder="הודעה…" className="min-h-11 flex-1" />
        <Pressable trackFrom="Chat" accessibilityRole="button" accessibilityLabel="שליחה" trackAs="send" onPress={send} className="size-11 items-center justify-center rounded-full bg-primary active:opacity-80">
          <Icon name="send" size={18} color={pal["accent-ink"]} />
        </Pressable>
      </View>
    </View>
  );
}
