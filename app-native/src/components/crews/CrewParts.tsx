import { useEffect, useState, type ReactNode } from "react";
import { Image, ScrollView, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { go, isRtl, showNotice, celebrate, L, useT, notify, activityById } from "@/lib/app";
import { answerCrewInvite, clockText, createCrew, dropLocalCrews, loadFriends, localCrews, shareLocalCrews, myCrewInvites, myCrews, shortDate, status, type Crew, type CrewEvent, type Member, type Status } from "@/lib/crews";
import { chatTitle, dropLocalChats, lastAt, localChats, myChats, others, shareLocalChats, startChat, type PChat } from "@/lib/chats";
import { displayNameOf, bidiIsolate } from "@/lib/format";
import { UserAvatar } from "@/components/social/UserAvatar";
import { FriendPicker } from "./FriendPicker";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionTitle } from "@/components/ui/headings";
import { LIFTED, useLift } from "@/components/ui/lifted";
import { cn } from "@/lib/utils";
import { Cascade } from "@/components/ui/motion";

/** A member as UserAvatar expects it. */
export const asUser = (m: Member) => ({ display_name: m.name, username: m.username, avatar_url: m.avatar_url });

export function CrewPic({ size = 44, pic }: { size?: number; pic?: string | null }) {
  const pal = usePal();
  if (pic) return <Image source={{ uri: pic }} accessibilityIgnoresInvertColors style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return (
    <View className="items-center justify-center rounded-full bg-accent" style={{ width: size, height: size }}>
      <Icon name="users" size={size * 0.48} color={pal.accent} />
    </View>
  );
}

export function StatusBadge({ ev }: { ev: CrewEvent }) {
  const t = useT(); const pal = usePal();
  const s: Status = status(ev);
  const tone = s === "open" ? { bg: pal["accent-wash"], fg: pal.accent } : s === "cancelled" ? { bg: pal["chip-bg"], fg: pal.danger } : { bg: pal["chip-bg"], fg: pal["ink-soft"] };
  return (
    <View className="self-start rounded-full px-2.5 py-0.5" style={{ backgroundColor: tone.bg }}>
      <Text weight="700" size={12} style={{ color: tone.fg }}>{t.crStatus[s]}</Text>
    </View>
  );
}

export function Hint({ children, icon }: { children: string; icon?: string }) {
  const pal = usePal();
  return (
    <View className="flex-row items-start gap-1.5">
      {icon ? <View className="pt-0.5"><Icon name={icon} size={15} color={pal["ink-faint"]} /></View> : null}
      <Text size={13.5} className="flex-1 text-ink-soft">{children}</Text>
    </View>
  );
}

/** "יאללה חבורה חדשה" next to the Social title; opens the card in place. */
export function NewCrewToggle({ trackAs, open, onPress }: { trackAs?: string; open: boolean; onPress: () => void }) {
  const t = useT(); const pal = usePal();
  return (
    <Pressable trackFrom="CrewParts" accessibilityRole="button" accessibilityState={{ expanded: open }} trackAs={trackAs} onPress={onPress}
      className={"flex-row items-center gap-1.5 rounded-full px-3.5 py-2 active:opacity-80 " + (open ? "border border-input bg-card" : "bg-primary")}>
      <Icon name={open ? "x" : "plus"} size={16} color={open ? pal.ink : pal["accent-ink"]} strokeWidth={2.3} />
      <Text weight="700" size={13.5} className={open ? "text-foreground" : "text-primary-foreground"}>{open ? t.crClose : t.crNewCrew}</Text>
    </Pressable>
  );
}

/** The new-crew card: a name, then who joins (mutual friends only). */
export function NewCrewCard({ onDone }: { onDone: () => void }) {
  const t = useT(); const pal = usePal();
  const [name, setName] = useState("");
  const [friends, setFriends] = useState<any[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [err, setErr] = useState("");
  useEffect(() => { loadFriends().then(setFriends); }, []);

  const toggle = (id: string) => { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); setErr(""); };
  const create = () => {
    if (!name.trim()) { setErr(t.crNeedName); return; }
    const c = createCrew(name, (friends || []).filter(u => sel.has(u.id)));
    celebrate({ kind: "crew", title: t.crewMadeTitle(bidiIsolate(c.name)), body: t.crewMadeBody });
    showNotice({ title: t.crMadeNotice(bidiIsolate(c.name)) });
    onDone();
    go("crew", { crewId: c.id });
  };

  return (
    <View className="gap-4 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row items-center gap-3">
        <CrewPic size={52} />
        <View className="flex-1 gap-1">
          <Text weight="700" size={13} className="text-ink-soft">{t.crCrewName}</Text>
          <Input value={name} onChangeText={v => { setName(v); setErr(""); }} maxLength={30} placeholder={t.crNamePh}
            invalid={!!err && !name.trim()} className="min-h-11" />
        </View>
      </View>
      <Text display weight="700" size={16}>{t.crWhoJoins} <Text size={13.5} className="text-ink-soft">· {t.crFriendsOnly}{sel.size ? ` · ${t.crPicked(sel.size)}` : ""}</Text></Text>
      <FriendPicker friends={friends} sel={sel} toggle={toggle} />
      {err ? <Text accessibilityRole="alert" weight="600" size={13.5} className="text-destructive">{err}</Text> : null}
      <Button trackFrom="CrewParts" variant="plate" label={t.crCreate} trackAs="new_crew_create" onPress={create} />
    </View>
  );
}

/** Crews and chats from before they were shared between phones: sent to the friends in them only when their maker says so. */
export function LocalOnlyCard() {
  const t: any = L(); const [asked, setAsked] = useState(false);
  const names = [...localCrews().map(c => c.name), ...localChats().map(chatTitle)];
  if (!names.length) return null;
  return (
    <View className="gap-2.5 rounded-2xl border border-border bg-card p-4">
      <Text weight="700">{t.localTitle}</Text>
      <Text size={13.5} numberOfLines={2}>{names.join(" · ")}</Text>
      <Text size={13} className="text-ink-soft">{asked ? t.localDropAsk : t.localBody}</Text>
      <View className="flex-row gap-2">
        {asked ? <Button trackFrom="CrewParts" size="sm" variant="outline" className="flex-1" label={t.ntBack} trackAs="local_drop_cancel" onPress={() => setAsked(false)} />
          : <Button trackFrom="CrewParts" size="sm" className="flex-1" label={t.localShare} trackAs="local_share" onPress={() => { shareLocalCrews(); shareLocalChats(); }} />}
        <Button trackFrom="CrewParts" size="sm" variant="outline" className="flex-1" labelClassName="text-destructive" label={t.localDrop} trackAs={asked ? "local_drop_confirm" : "local_drop"} onPress={() => { if (!asked) { setAsked(true); return; } dropLocalCrews(); dropLocalChats(); notify(); }} />
      </View>
    </View>
  );
}

/** Crews waiting for my answer (I chose to be asked first in Settings): join or decline. */
export function CrewInvites() {
  const t = useT();
  const list = myCrewInvites();
  if (!list.length) return null;
  return (
    <View className="gap-3">
      <SectionTitle>{t.crInvites}</SectionTitle>
      <View className="gap-2">{list.map(c => (
        <View key={c.id} className="gap-2.5 rounded-2xl border border-primary bg-accent p-3">
          <View className="flex-row items-center gap-3">
            <CrewPic size={46} pic={c.pic} />
            <View className="flex-1">
              <Text weight="700" numberOfLines={1}>{c.name}</Text>
              <Text size={13} numberOfLines={1} className="text-ink-soft">{t.crMembers(c.members.length)} · {c.members.slice(0, 3).map(m => bidiIsolate(m.name)).join(", ")}</Text>
            </View>
          </View>
          <View className="flex-row gap-2">
            <Button trackFrom="CrewParts" size="sm" className="flex-1" label={t.crJoin} trackAs="crew_invite_accept" onPress={() => answerCrewInvite(c, true)} />
            <Button trackFrom="CrewParts" size="sm" variant="outline" className="flex-1" label={t.crNoThanks} trackAs="crew_invite_decline" onPress={() => answerCrewInvite(c, false)} />
          </View>
        </View>))}
      </View>
    </View>
  );
}

/** "החבורות שלי": one row per crew. `list` narrows it to search matches. */
export function CrewsList({ list = myCrews(), title, empty, end }: { list?: Crew[]; title?: string; empty?: string; end?: ReactNode }) {
  const t = useT(); const pal = usePal(); const lift = useLift();
  if (!list.length) return empty ? <EmptyBlock title={title ?? t.crMyCrews} text={empty} icon="users" end={end} /> : null;
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-3"><SectionTitle>{title ?? t.crMyCrews}</SectionTitle>{end}</View>
      <View className="gap-2">{list.map(c => {
        const open = c.events.filter(e => status(e) !== "cancelled").length;
        return (
          <Cascade key={c.id}><Pressable trackFrom="CrewParts" accessibilityRole="button" trackAs="crew_open" onPress={() => go("crew", { crewId: c.id })} style={lift}
            className={cn(LIFTED, "flex-row items-center gap-3 px-3 py-2.5 active:opacity-80")}>
            <CrewPic size={46} pic={c.pic} />
            <View className="flex-1">
              <Text weight="700" numberOfLines={1}>{c.name}</Text>
              <Text size={13} numberOfLines={1} className="text-ink-soft">{t.crMembers(c.members.length)}{open ? ` · ${t.crActs(open)}` : ""}</Text>
            </View>
            <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal["ink-faint"]} />
          </Pressable></Cascade>
        );
      })}</View>
    </View>
  );
}

const timeText = (at: number) => {
  const d = new Date(at), now = new Date();
  return d.toDateString() === now.toDateString() ? clockText(at) : shortDate(at);
};

/** The friend picker for a new personal chat: one friend, or several for a group chat. */
function NewChatCard({ onDone }: { onDone: () => void }) {
  const t = useT(); const pal = usePal();
  const [friends, setFriends] = useState<any[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => { loadFriends().then(setFriends); }, []);
  const toggle = (id: string) => { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); };
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <Text display weight="700" size={16}>{t.crWhoTalk} <Text size={13.5} className="text-ink-soft">· {t.crOneOrMore}{sel.size ? ` · ${t.crPicked(sel.size)}` : ""}</Text></Text>
      <FriendPicker friends={friends} sel={sel} toggle={toggle} />
      <View className="flex-row gap-2">
        <Button trackFrom="CrewParts" className="flex-1" disabled={!sel.size} label={t.crOpenChat}
          trackAs="new_chat_open" onPress={() => { const c = startChat((friends || []).filter(u => sel.has(u.id))); onDone(); go("chat", { chatId: c.id }); }} />
        <Button trackFrom="CrewParts" variant="outline" className="flex-1" label={t.crCancel} trackAs="new_chat_cancel" onPress={onDone} />
      </View>
    </View>
  );
}

/** "צ'אטים": personal chats, one row each, newest first. Only the people in a chat see it. */
export function ChatsSection({ rows, title, empty, canCreate }: { rows?: PChat[]; title?: string; empty?: string; canCreate?: boolean }) {
  const t = useT(); const pal = usePal(); const lift = useLift();
  const [picking, setPicking] = useState(false);
  const list = rows ?? myChats();
  if (!list.length && !canCreate && !empty) return null;
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <SectionTitle>{title ?? t.crChats}</SectionTitle>
        {canCreate ? <Button trackFrom="CrewParts" size="sm" variant="outline" label={picking ? t.crClose : t.crNewChat} trackAs={picking ? "new_chat_close" : "new_chat"} onPress={() => setPicking(!picking)}>
          <Icon name={picking ? "x" : "plus"} size={15} color={pal.ink} /></Button> : null}
      </View>
      {picking ? <NewChatCard onDone={() => setPicking(false)} /> : null}
      {!list.length ? (empty ? <EmptyState card scene="chats" height={80} body={empty} /> : null)
        : <View className="gap-2">{list.map(c => {
            const o = others(c); const last = c.messages[c.messages.length - 1];
            return (
              <Cascade key={c.id}><Pressable trackFrom="CrewParts" accessibilityRole="button" trackAs="chat_open" onPress={() => go("chat", { chatId: c.id })} style={lift}
                className={cn(LIFTED, "flex-row items-center gap-3 px-3 py-2.5 active:opacity-80")}>
                {o.length === 1 ? <UserAvatar u={asUser(o[0])} size={46} /> : <CrewPic size={46} />}
                <View className="flex-1">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text weight="700" numberOfLines={1} className="flex-1">{chatTitle(c)}</Text>
                    <Text size={12} className="text-ink-faint">{timeText(lastAt(c))}</Text>
                  </View>
                  <Text size={13} numberOfLines={1} className="text-ink-soft">{last ? last.text || activityById(last.activityId || null)?.title || "" : t.crNoMessages}</Text>
                </View>
              </Pressable></Cascade>
            );
          })}</View>}
    </View>
  );
}

/** A section that is always on screen, with a short line when it has nothing yet. */
function EmptyBlock({ title, text, icon, end }: { title: string; text: string; icon: string; end?: ReactNode }) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-3"><SectionTitle>{title}</SectionTitle>{end}</View>
      <EmptyState card scene={icon === "send" ? "chats" : "crews"} height={80} body={text} />
    </View>
  );
}
