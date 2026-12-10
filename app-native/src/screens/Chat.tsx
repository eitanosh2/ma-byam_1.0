import { useState } from "react";
import { Pressable, View } from "react-native";
import { S, useApp, back, isRtl } from "@/lib/app";
import { chatById, chatTitle, others, sendMessage } from "@/lib/chats";
import { meId } from "@/lib/crews";
import { asUser, CrewPic, Hint } from "@/components/crews/CrewParts";
import { UserAvatar } from "@/components/social/UserAvatar";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

/** A personal chat: one friend, or a few. Only the people in it see it. */
export default function ChatScreen() {
  useApp(); const pal = usePal();
  const c = chatById(S.params.chatId);
  const [text, setText] = useState("");
  const back_ = (
    <Pressable accessibilityRole="button" onPress={() => back("social")} className="flex-row items-center gap-1 self-start rounded-full py-1.5 pe-2 active:opacity-70">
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
      {back_}
      <View className="flex-row items-center gap-3">
        {o.length === 1 ? <UserAvatar u={asUser(o[0])} size={52} /> : <CrewPic size={52} />}
        <View className="flex-1">
          <Text display weight="800" size={22} numberOfLines={2}>{chatTitle(c)}</Text>
          {o.length > 1 ? <Text size={13} className="text-ink-soft">{c.members.length} משתתפים</Text> : null}
        </View>
      </View>
      <Hint icon="lock">רק מי שבצ׳אט הזה רואה אותו.</Hint>
      <View className="min-h-[200px] gap-2.5 rounded-2xl bg-secondary p-3">
        {!c.messages.length ? <Text size={13.5} className="py-6 text-center text-ink-soft">עוד אין הודעות. אפשר להתחיל.</Text> : null}
        {c.messages.map((m, i) => {
          const mine = m.from === meId();
          const who = byId[m.from] || { id: m.from, name: "?", username: "", avatar_url: null };
          return (
            <View key={i} className={"flex-row items-end gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {mine ? null : <UserAvatar u={asUser(who)} size={26} />}
              <View className={"max-w-[82%] gap-1 rounded-2xl px-3 py-2 " + (mine ? "bg-primary" : "border border-border bg-card")}>
                {mine || o.length < 2 ? null : <Text size={12} weight="700" className="text-ink-soft">{who.name}</Text>}
                <Text className={mine ? "text-primary-foreground" : undefined}>{m.text}</Text>
                <Text size={11} className={mine ? "text-primary-foreground opacity-80" : "text-ink-faint"}>{time(m.at)}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <View className="flex-row items-center gap-2">
        <Input value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" maxLength={300} placeholder="הודעה…" className="min-h-11 flex-1" />
        <Pressable accessibilityRole="button" accessibilityLabel="שליחה" onPress={send} className="size-11 items-center justify-center rounded-full bg-primary active:opacity-80">
          <Icon name="send" size={18} color={pal["accent-ink"]} />
        </Pressable>
      </View>
    </View>
  );
}
