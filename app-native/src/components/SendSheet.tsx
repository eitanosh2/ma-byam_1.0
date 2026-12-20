import { useEffect, useState } from "react";
import { Animated, BackHandler, Platform, ScrollView, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useApp, useT, notify, showNotice, activityById, logAction } from "@/lib/app";
import { myCrews, loadFriends, sendActivityToCrew } from "@/lib/crews";
import { myChats, chatTitle, others, startChat, sendActivityToChat } from "@/lib/chats";
import { trackActivity } from "@/lib/track";
import { displayNameOf } from "@/lib/format";
import { useCol } from "@/lib/home";
import { Icon } from "@/components/shared/Svg";
import { PlateImage } from "@/components/activity/PlateImage";
import { CrewPic } from "@/components/crews/CrewParts";
import { UserAvatar } from "@/components/social/UserAvatar";
import { SearchField } from "@/components/ui/search-field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useSheetPresence } from "@/components/ui/motion";

const close = () => { S.sendActivityId = null; notify(); };
type Target = { key: string; name: string; sub?: string; avatar: React.ReactNode };

/**
 * "Send to…" (2026-12-11): sends one activity into private chats and crews. Crews, existing chats, then mutual friends
 * who have no one-to-one chat yet (picking one opens that chat). Several can be picked; an optional note goes with it.
 */
export default function SendSheet() {
  useApp();
  const t: any = useT(); const pal = useCol();
  const insets = useSafeAreaInsets();
  const id = S.sendActivityId;
  const { id: shownId, style } = useSheetPresence(id);
  const a = activityById(shownId);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [friends, setFriends] = useState<any[] | null>(null);

  useEffect(() => {
    if (!id) return;
    setQ(""); setNote(""); setSel(new Set()); setFriends(null);
    loadFriends().then(setFriends).catch(() => setFriends([]));
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { close(); return true; });
    let onKey: any;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); e.stopImmediatePropagation(); } };
      document.addEventListener("keydown", onKey, true);
    }
    return () => { sub.remove(); if (onKey) document.removeEventListener("keydown", onKey, true); };
  }, [id]);

  if (!a) return null;
  const chats = myChats();
  const soloIds = new Set(chats.filter(c => others(c).length === 1).map(c => others(c)[0].id));
  const crews: Target[] = myCrews().map(c => ({ key: "crew:" + c.id, name: c.name, sub: t.sendMembers(c.members.length), avatar: <CrewPic size={42} pic={c.pic} /> }));
  const chatRows: Target[] = chats.map(c => {
    const o = others(c);
    return { key: "chat:" + c.id, name: chatTitle(c), sub: o.length > 1 ? t.sendGroupChat : o[0]?.username ? "@" + o[0].username : undefined,
      avatar: <UserAvatar u={{ id: o[0]?.id, username: o[0]?.username, display_name: o[0]?.name, avatar_url: o[0]?.avatar_url }} size={42} /> };
  });
  const people: Target[] = (friends || []).filter(u => !soloIds.has(u.id)).map(u => ({ key: "user:" + u.id, name: displayNameOf(u), sub: "@" + u.username, avatar: <UserAvatar u={u} size={42} /> }));
  const match = (r: Target) => !q.trim() || (r.name + " " + (r.sub || "")).toLowerCase().includes(q.trim().toLowerCase());
  const sections: [string, Target[]][] = [[t.sendCrews, crews.filter(match)], [t.sendChats, chatRows.filter(match)], [t.sendFriends, people.filter(match)]];
  const any = sections.some(([, l]) => l.length);
  const toggle = (k: string) => { const n = new Set(sel); n.has(k) ? n.delete(k) : n.add(k); setSel(n); };

  const send = () => {
    sel.forEach(k => {
      const [kind, kid] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
      if (kind === "crew") { const c = myCrews().find(x => x.id === kid); if (c) { sendActivityToCrew(c, a.id, note); trackActivity("send_crew", a.id); } }
      else if (kind === "chat") { const c = myChats().find(x => x.id === kid); if (c) { sendActivityToChat(c, a.id, note); trackActivity("send_chat", a.id); } }
      else { const u = (friends || []).find(x => x.id === kid); if (u) { sendActivityToChat(startChat([u]), a.id, note); trackActivity("send_chat", a.id); } }
    });
    logAction("share", a.id);
    showNotice({ title: t.sentNotice(sel.size) });
    close();
  };

  // above the activity page (100), which the sheet is opened from; below the activity map (200) and popups
  return (
    <Animated.View accessibilityViewIsModal pointerEvents={id ? "auto" : "none"} style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, zIndex: 150, elevation: 150 }, style]}>
      <Pressable trackFrom="SendSheet" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="backdrop" noTrack onPress={close} style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, backgroundColor: "rgba(0,0,0,0.45)" }} />
      <View className="mt-auto max-h-[88%] rounded-t-[28px] bg-card px-4 pt-3" style={{ paddingBottom: 14 + insets.bottom }}>
        <View className="mb-2 h-1 w-10 self-center rounded-full bg-border" />
        <View className="flex-row items-center gap-3 pb-3">
          <PlateImage a={a} style={{ width: 48, height: 48, borderRadius: 12 }} />
          <View className="min-w-0 flex-1">
            <Text display weight="800" size={18}>{t.sendTitle}</Text>
            <Text size={13} numberOfLines={1} className="text-ink-soft">{a.title}</Text>
          </View>
          <Pressable trackFrom="SendSheet" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="close" onPress={close} hitSlop={8} className="size-9 items-center justify-center rounded-full border border-border">
            <Icon name="x" size={17} color={pal.ink} strokeWidth={2.1} />
          </Pressable>
        </View>
        <SearchField value={q} onChangeText={setQ} placeholder={t.sendSearch} />
        <ScrollView className="mt-2" style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
          {friends === null && !crews.length && !chatRows.length ? <Text size={13.5} className="py-6 text-center text-ink-soft">…</Text>
            : !any ? <Text size={13.5} className="py-6 text-center text-ink-soft">{q.trim() ? t.emptyStateMsg : t.sendEmpty}</Text>
            : sections.map(([title, list]) => list.length ? (
              <View key={title} className="gap-0.5 pb-2">
                <Text weight="700" size={13} className="pb-1 pt-2 text-ink-soft">{title}</Text>
                {list.map(r => {
                  const on = sel.has(r.key);
                  return (
                    <Pressable trackFrom="SendSheet" key={r.key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} trackAs="target" noTrack onPress={() => toggle(r.key)}
                      className={"flex-row items-center gap-3 rounded-2xl px-2 py-2 active:opacity-70" + (on ? " bg-accent" : "")}>
                      {r.avatar}
                      <View className="min-w-0 flex-1">
                        <Text weight="700" numberOfLines={1}>{r.name}</Text>
                        {r.sub ? <Text size={12.5} numberOfLines={1} className="text-ink-soft">{r.sub}</Text> : null}
                      </View>
                      <View className="size-6 items-center justify-center rounded-full border-2" style={{ borderColor: on ? pal.accent : pal.line, backgroundColor: on ? pal.accent : "transparent" }}>
                        {on ? <Icon name="check" size={14} color={pal["accent-ink"]} strokeWidth={3} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>) : null)}
        </ScrollView>
        {sel.size ? (
          <View className="gap-2 border-t border-border pt-3">
            <Input value={note} onChangeText={setNote} maxLength={200} placeholder={t.sendNote} className="min-h-11" />
            <Button trackFrom="SendSheet" label={t.sendBtn(sel.size)} trackAs="send" onPress={send}><Icon name="send" size={16} color={pal["accent-ink"]} /></Button>
          </View>) : null}
      </View>
    </Animated.View>
  );
}
