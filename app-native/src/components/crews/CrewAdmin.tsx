import { useEffect, useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { go, showNotice, useT } from "@/lib/app";
import {
  addMembers, crewByInvite, friendsToAdd, inviteLink, inviteMessage, joinByCode, resetInvite, setPendingInvite,
  type Crew, type CrewPeek,
} from "@/lib/crews";
import { copyText, shareNative, shareWhatsApp } from "@/lib/share";
import { trackUsage } from "@/lib/usage";
import { bidiIsolate } from "@/lib/format";
import { UserAvatar } from "@/components/social/UserAvatar";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { CrewPic, Hint } from "./CrewParts";
import { FriendPicker } from "./FriendPicker";
import { Platform } from "react-native";

/** Admins only: the invite link with WhatsApp, copy and a new code. */
export function InviteCard({ c }: { c: Crew }) {
  const t = useT(); const pal = usePal();
  const link = inviteLink(c);
  const [copied, setCopied] = useState(false);
  const [asked, setAsked] = useState(false);
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <Text display weight="800" size={18}>{t.crLinkTitle}</Text>
      <Hint>{t.crLinkHint}</Hint>
      <View className="rounded-xl bg-secondary px-3 py-2.5">
        <Text size={13} numberOfLines={1} selectable style={{ writingDirection: "ltr", textAlign: "left" }}>{c.invite ? link : "…"}</Text>
      </View>
      <Button trackFrom="CrewAdmin" label={t.crWhatsapp} disabled={!c.invite} trackAs="invite_whatsapp" onPress={() => { trackUsage("invite", "crew"); shareWhatsApp(inviteMessage(c)); }}>
        <Icon name="send" size={16} color={pal["accent-ink"]} />
      </Button>
      <View className="flex-row gap-2">
        <Button trackFrom="CrewAdmin" variant="outline" className="flex-1" disabled={!c.invite} label={copied ? t.crCopied : t.crCopyLink}
          trackAs="invite_copy" onPress={async () => { if (await copyText(link)) { trackUsage("invite", "crew"); setCopied(true); setTimeout(() => setCopied(false), 2000); } }}>
          <Icon name={copied ? "check" : "tag"} size={16} color={pal.ink} />
        </Button>
        {Platform.OS !== "web" ? <Button trackFrom="CrewAdmin" variant="outline" className="flex-1" label={t.crMoreApps} trackAs="invite_more_apps" onPress={() => { trackUsage("invite", "crew"); shareNative(inviteMessage(c)); }} /> : null}
      </View>
      {asked ? (
        <View className="gap-2 rounded-xl bg-secondary p-3">
          <Text size={13.5}>{t.crOldLinkStops}</Text>
          <View className="flex-row gap-2">
            <Button trackFrom="CrewAdmin" size="sm" className="flex-1" label={t.crNewLink} trackAs="invite_new_link_confirm" onPress={() => { resetInvite(c); setAsked(false); showNotice({ title: t.crNewLinkMade }); }} />
            <Button trackFrom="CrewAdmin" size="sm" variant="outline" className="flex-1" label={t.crCancel} trackAs="invite_new_link_cancel" onPress={() => setAsked(false)} />
          </View>
        </View>
      ) : <Pressable trackFrom="CrewAdmin" accessibilityRole="button" trackAs="invite_new_link" onPress={() => setAsked(true)} className="self-start py-1"><Text size={13} weight="700" className="text-ink-soft underline">{t.crMakeNewLink}</Text></Pressable>}
    </View>
  );
}

/** Admins only: add mutual friends who are not in the crew yet. */
export function AddMembersCard({ c, onDone }: { c: Crew; onDone: () => void }) {
  const t = useT(); const pal = usePal();
  const [list, setList] = useState<any[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => { friendsToAdd(c).then(setList); }, [c.members.length]);
  const toggle = (id: string) => { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); };
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <Text display weight="800" size={18}>{t.crAddFriends}</Text>
      <FriendPicker friends={list} sel={sel} toggle={toggle} exclude={c.members.map(m => m.id)} />
      <View className="flex-row gap-2">
        <Button trackFrom="CrewAdmin" className="flex-1" disabled={!sel.size} label={sel.size ? t.crAddN(sel.size) : t.crAdd}
          trackAs="add_members_confirm" onPress={() => { addMembers(c, (list || []).filter(u => sel.has(u.id))); onDone(); }} />
        <Button trackFrom="CrewAdmin" variant="outline" className="flex-1" label={t.crCancel} trackAs="add_members_cancel" onPress={onDone} />
      </View>
    </View>
  );
}

/** Shown on Social when someone opened an invite link: join or dismiss. */
export function JoinCard({ code }: { code: string }) {
  const t = useT();
  const [c, setC] = useState<CrewPeek | null | undefined>(undefined); // undefined: still looking
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; crewByInvite(code).then(x => { if (on) setC(x); }, () => { if (on) setMsg(t.crOffline); }); return () => { on = false; }; }, [code]);
  const join = async () => {
    setBusy(true);
    try {
      const id = await joinByCode(code);
      if (!id) { setC(null); return; }
      setPendingInvite(null); go("crew", { crewId: id });
    } catch { setMsg(t.crJoinFailed); } finally { setBusy(false); }
  };
  if (!c) {
    return (
      <View className="gap-2 rounded-2xl border border-border bg-card p-4">
        <Text weight="700">{msg || (c === undefined ? t.crChecking : t.crLinkDead)}</Text>
        {c === null ? <Text size={13.5} className="text-ink-soft">{t.crAskNewLink}</Text> : null}
        <Button trackFrom="CrewAdmin" size="sm" variant="outline" label={t.crClose} trackAs="join_invite_close" onPress={() => setPendingInvite(null)} />
      </View>
    );
  }
  return (
    <View className="items-center gap-3 rounded-2xl border border-primary bg-accent p-4">
      <CrewPic size={56} pic={c.pic} />
      <Text display weight="800" size={20} className="text-center">{t.crInviteTo(bidiIsolate(c.name))}</Text>
      <Text size={13.5} className="text-center text-ink-soft">{c.mine ? t.crAlreadyIn : t.crPeekMembers(c.members)}</Text>
      {msg ? <Text size={13.5} className="text-center">{msg}</Text> : null}
      <View className="w-full flex-row gap-2">
        <Button trackFrom="CrewAdmin" className="flex-1" disabled={busy} label={c.mine ? t.crEnter : t.crJoin} trackAs="join_invite_accept" onPress={join} />
        <Button trackFrom="CrewAdmin" variant="outline" className="flex-1" label={t.crNotNow} trackAs="join_invite_later" onPress={() => setPendingInvite(null)} />
      </View>
    </View>
  );
}
