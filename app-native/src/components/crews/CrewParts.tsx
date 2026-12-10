import { useEffect, useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { go, isRtl, showNotice } from "@/lib/app";
import { actsText, createCrew, loadFriends, myCrews, status, STATUS_LABEL, type Crew, type CrewEvent, type Member, type Status } from "@/lib/crews";
import { chatTitle, lastAt, myChats, others, startChat, type PChat } from "@/lib/chats";
import { displayNameOf } from "@/lib/format";
import { UserAvatar } from "@/components/social/UserAvatar";
import { FriendPicker } from "./FriendPicker";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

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
  const pal = usePal();
  const s: Status = status(ev);
  const tone = s === "open" ? { bg: pal["accent-wash"], fg: pal.accent } : s === "cancelled" ? { bg: pal["chip-bg"], fg: pal.danger } : { bg: pal["chip-bg"], fg: pal["ink-soft"] };
  return (
    <View className="self-start rounded-full px-2.5 py-0.5" style={{ backgroundColor: tone.bg }}>
      <Text weight="700" size={12} style={{ color: tone.fg }}>{STATUS_LABEL[s]}</Text>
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
export function NewCrewToggle({ open, onPress }: { open: boolean; onPress: () => void }) {
  const pal = usePal();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress}
      className={"flex-row items-center gap-1.5 rounded-full px-3.5 py-2 active:opacity-80 " + (open ? "border border-input bg-card" : "bg-primary")}>
      <Icon name={open ? "x" : "plus"} size={16} color={open ? pal.ink : pal["accent-ink"]} strokeWidth={2.3} />
      <Text weight="700" size={13.5} className={open ? "text-foreground" : "text-primary-foreground"}>{open ? "סגירה" : "יאללה חבורה חדשה"}</Text>
    </Pressable>
  );
}

/** The new-crew card: a name, then who joins (mutual friends only). Nothing is written to the database. */
export function NewCrewCard({ onDone }: { onDone: () => void }) {
  const pal = usePal();
  const [name, setName] = useState("");
  const [friends, setFriends] = useState<any[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [err, setErr] = useState("");
  useEffect(() => { loadFriends().then(setFriends); }, []);

  const toggle = (id: string) => { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); setErr(""); };
  const create = () => {
    const noName = !name.trim(), noFriends = !sel.size;
    if (noName || noFriends) {
      setErr(noName && noFriends ? "צריך לתת שם לחבורה ולבחור לפחות חבר אחד." : noName ? "צריך לתת שם לחבורה." : "צריך לבחור לפחות חבר אחד.");
      return;
    }
    const c = createCrew(name, (friends || []).filter(u => sel.has(u.id)));
    showNotice({ title: `החבורה "${c.name}" נוצרה`, body: "נשמר רק במכשיר הזה בינתיים." });
    onDone();
    go("crew", { crewId: c.id });
  };

  return (
    <View className="gap-4 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row items-center gap-3">
        <CrewPic size={52} />
        <View className="flex-1 gap-1">
          <Text weight="700" size={13} className="text-ink-soft">שם החבורה</Text>
          <Input value={name} onChangeText={v => { setName(v); setErr(""); }} maxLength={30} placeholder="למשל: החבורה מהשכונה"
            invalid={!!err && !name.trim()} className="min-h-11" />
        </View>
      </View>
      <Text display weight="700" size={16}>מי מצטרף? <Text size={13.5} className="text-ink-soft">· רק חברים{sel.size ? ` · נבחרו ${sel.size}` : ""}</Text></Text>
      <FriendPicker friends={friends} sel={sel} toggle={toggle} />
      {err ? <Text accessibilityRole="alert" weight="600" size={13.5} className="text-destructive">{err}</Text> : null}
      <Button variant="plate" label="יאללה, יוצרים חבורה!" onPress={create} />
    </View>
  );
}

/** "החבורות שלי": one row per crew. `list` narrows it to search matches. */
export function CrewsList({ list = myCrews(), title = "החבורות שלי", empty, end }: { list?: Crew[]; title?: string; empty?: string; end?: ReactNode }) {
  const pal = usePal();
  if (!list.length) return empty ? <EmptyBlock title={title} text={empty} icon="users" end={end} /> : null;
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-3"><Text display weight="800" size={22}>{title}</Text>{end}</View>
      <View className="gap-2">{list.map(c => {
        const open = c.events.filter(e => status(e) !== "cancelled").length;
        return (
          <Pressable key={c.id} accessibilityRole="button" onPress={() => go("crew", { crewId: c.id })}
            className="flex-row items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5 active:opacity-80">
            <CrewPic size={46} pic={c.pic} />
            <View className="flex-1">
              <Text weight="700" numberOfLines={1}>{c.name}</Text>
              <Text size={13} numberOfLines={1} className="text-ink-soft">{c.members.length} חברים{open ? ` · ${actsText(open)}` : ""}</Text>
            </View>
            <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal["ink-faint"]} />
          </Pressable>
        );
      })}</View>
    </View>
  );
}

const timeText = (at: number) => {
  const d = new Date(at), now = new Date();
  return d.toDateString() === now.toDateString() ? d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("he-IL", { day: "numeric", month: "numeric" });
};

/** The friend picker for a new personal chat: one friend, or several for a group chat. */
function NewChatCard({ onDone }: { onDone: () => void }) {
  const pal = usePal();
  const [friends, setFriends] = useState<any[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => { loadFriends().then(setFriends); }, []);
  const toggle = (id: string) => { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); };
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <Text display weight="700" size={16}>עם מי מדברים? <Text size={13.5} className="text-ink-soft">· אחד או כמה חברים{sel.size ? ` · נבחרו ${sel.size}` : ""}</Text></Text>
      <FriendPicker friends={friends} sel={sel} toggle={toggle} />
      <View className="flex-row gap-2">
        <Button className="flex-1" disabled={!sel.size} label="פתיחת צ׳אט"
          onPress={() => { const c = startChat((friends || []).filter(u => sel.has(u.id))); onDone(); go("chat", { chatId: c.id }); }} />
        <Button variant="outline" className="flex-1" label="ביטול" onPress={onDone} />
      </View>
    </View>
  );
}

/** "צ'אטים": personal chats, one row each, newest first. Only the people in a chat see it. */
export function ChatsSection({ rows, title = "צ'אטים", empty, canCreate }: { rows?: PChat[]; title?: string; empty?: string; canCreate?: boolean }) {
  const pal = usePal();
  const [picking, setPicking] = useState(false);
  const list = rows ?? myChats();
  if (!list.length && !canCreate && !empty) return null;
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text display weight="800" size={22}>{title}</Text>
        {canCreate ? <Button size="sm" variant="outline" label={picking ? "סגירה" : "צ׳אט חדש"} onPress={() => setPicking(!picking)}>
          <Icon name={picking ? "x" : "plus"} size={15} color={pal.ink} /></Button> : null}
      </View>
      {picking ? <NewChatCard onDone={() => setPicking(false)} /> : null}
      {!list.length ? (empty ? <View className="items-center gap-2 rounded-2xl border border-dashed border-input px-5 py-5">
          <Icon name="send" size={22} color={pal["ink-faint"]} />
          <Text size={13.5} className="text-center text-ink-soft">{empty}</Text></View> : null)
        : <View className="gap-2">{list.map(c => {
            const o = others(c); const last = c.messages[c.messages.length - 1];
            return (
              <Pressable key={c.id} accessibilityRole="button" onPress={() => go("chat", { chatId: c.id })}
                className="flex-row items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5 active:opacity-80">
                {o.length === 1 ? <UserAvatar u={asUser(o[0])} size={46} /> : <CrewPic size={46} />}
                <View className="flex-1">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text weight="700" numberOfLines={1} className="flex-1">{chatTitle(c)}</Text>
                    <Text size={12} className="text-ink-faint">{timeText(lastAt(c))}</Text>
                  </View>
                  <Text size={13} numberOfLines={1} className="text-ink-soft">{last ? last.text : "עוד אין הודעות"}</Text>
                </View>
              </Pressable>
            );
          })}</View>}
    </View>
  );
}

/** A section that is always on screen, with a short line when it has nothing yet. */
function EmptyBlock({ title, text, icon, end }: { title: string; text: string; icon: string; end?: ReactNode }) {
  const pal = usePal();
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-3"><Text display weight="800" size={22}>{title}</Text>{end}</View>
      <View className="items-center gap-2 rounded-2xl border border-dashed border-input px-5 py-5">
        <Icon name={icon} size={22} color={pal["ink-faint"]} />
        <Text size={13.5} className="text-center text-ink-soft">{text}</Text>
      </View>
    </View>
  );
}
