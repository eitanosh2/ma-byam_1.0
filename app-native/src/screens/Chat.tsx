import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, back, isRtl, goRoot, toast } from "@/lib/app";
import { chatById, chatTitle, leaveChat, otherLeft, others, sendMessage } from "@/lib/chats";
import { confirmAsync } from "@/lib/detail";
import { openSafety } from "@/lib/safety";
import { Button } from "@/components/ui/button";
import { FlagButton } from "@/components/safety/SafetySheet";
import { meId, clockText } from "@/lib/crews";
import { openProfile } from "@/lib/social";
import { bidiIsolate } from "@/lib/format";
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
  const t = useT(); const pal = usePal();
  const c = chatById(S.params.chatId);
  const [text, setText] = useState("");
  const back_ = (
    <Pressable trackFrom="Chat" accessibilityRole="button" trackAs="back" onPress={() => back("social")} className="flex-row items-center gap-1 self-start rounded-full py-1.5 pe-2 active:opacity-70">
      <Icon name={isRtl() ? "chevronBack" : "chevron"} color={pal.ink} /><Text weight="700">{t.socialTab}</Text>
    </Pressable>
  );
  if (!c) return back_;
  const o = others(c);
  const byId = Object.fromEntries(c.members.map(m => [m.id, m]));
  const gone = otherLeft(c);
  const send = () => { sendMessage(c, text); setText(""); };
  const leave = async () => { if (!(await confirmAsync(t.chLeaveAsk, t.chLeave, t.cancel))) return; leaveChat(c); goRoot("social"); toast(t.chLeft); };
  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between">{back_}<MuteButton room={c.id} /></View>
      {o.length === 1 ? (
        // one-to-one: the picture and name are the way to their profile (back returns here)
        <Pressable trackFrom="Chat" accessibilityRole="button" accessibilityLabel={t.crProfileOf(bidiIsolate(o[0].name))} trackAs="header_profile" onPress={() => openProfile(o[0].id)}
          className="flex-row items-center gap-3 self-start active:opacity-70">
          <UserAvatar u={asUser(o[0])} size={52} />
          <Text display weight="800" size={22} numberOfLines={2} className="shrink">{chatTitle(c)}</Text>
        </Pressable>
      ) : (
        <View className="flex-row items-center gap-3">
          <CrewPic size={52} />
          <View className="flex-1">
            <Text display weight="800" size={22} numberOfLines={2}>{chatTitle(c)}</Text>
            <Text size={13} className="text-ink-soft">{t.crParticipants(c.members.filter(m => !(m as any).left).length)}</Text>
          </View>
        </View>
      )}
      <Hint icon="lock">{t.crChatPrivate}</Hint>
      {isMuted(c.id) ? <Hint icon="bellOff">{t.ntMuted}</Hint> : c.messages.length ? <PushCard /> : null}
      <View className="min-h-[200px] gap-2.5 rounded-2xl bg-accent p-3">
        {!c.messages.length ? <EmptyState scene="chatEmpty" height={90} title={t.crIceTitle} body={t.crIceBody} /> : null}
        {c.messages.map((m, i) => {
          if (S.blocked.has(m.from)) return null;
          const mine = m.from === meId();
          const who = byId[m.from] || { id: m.from, name: "?", username: "", avatar_url: null };
          return (
            <View key={m.id || i} className={"flex-row items-end gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {mine ? null : (
                <Pressable trackFrom="Chat" accessibilityRole="button" accessibilityLabel={t.crProfileOf(bidiIsolate(who.name))} trackAs="sender_profile" onPress={() => openProfile(who.id)} className="active:opacity-70">
                  <UserAvatar u={asUser(who)} size={26} />
                </Pressable>
              )}
              <View className={"max-w-[82%] gap-1 rounded-2xl px-3 py-2 " + (mine ? "bg-primary" : "border border-border bg-card")}>
                {mine || o.length < 2 ? null : <Text size={12} weight="700" className="text-ink-soft">{who.name}</Text>}
                {m.activityId && activityById(m.activityId) ? <View style={{ minWidth: 220 }}><ActivityMini a={activityById(m.activityId)} /></View> : null}
                {m.text ? <Text className={mine ? "text-primary-foreground" : undefined}>{m.text}</Text> : null}
                <View className="flex-row items-center gap-2">
                  <Text size={11} className={mine ? "text-primary-foreground opacity-80" : "text-ink-faint"}>{clockText(m.at)}</Text>
                  {mine || !(m as any).id ? null : <FlagButton size={12} target={{ kind: "chat_message", ref: (m as any).id, userId: who.id, name: who.name }} />}
                </View>
              </View>
            </View>
          );
        })}
      </View>
      {gone ? <Hint icon="x">{t.chOtherLeft}</Hint> : (
      <View className="flex-row items-center gap-2">
        <Input value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" maxLength={300} placeholder={t.crMessagePh} className="min-h-11 flex-1" />
        <Pressable trackFrom="Chat" accessibilityRole="button" accessibilityLabel={t.crSend} trackAs="send" onPress={send} className="size-11 items-center justify-center rounded-full bg-primary active:opacity-80">
          <Icon name="send" size={18} color={pal["accent-ink"]} />
        </Pressable>
      </View>)}
      <View className="flex-row flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button trackFrom="Chat" size="sm" variant="outline" label={t.chLeave} trackAs="leave_chat" onPress={leave} />
        {o.length === 1 ? <Button trackFrom="Chat" size="sm" variant="outline" label={t.sfMenu} trackAs="report_or_block" onPress={() => openSafety({ kind: "user", ref: o[0].id, userId: o[0].id, name: o[0].name })} /> : null}
      </View>
    </View>
  );
}
