import { useEffect, useState, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import * as ImagePicker from "expo-image-picker";
import { S, useT, useApp, back, go, goRoot, isRtl, showNotice, activityById } from "@/lib/app";
import {
  crewById, postCrewChat, renameCrew, setCrewPic, isAdmin, isAdminId, removeMember, cancelCrewInvite, setAdmin, meId, newEvent, leaveCrew, status, counts, eventActivity, eventTitle, meetSet, meetLine, meetSig,
  meetCenter, meetMsgLine, sysLine, clockText, weekdayText, post, updateEvent, isoDay, dayText, isActive, eventOver, syncStages, publishMeet, isSender, stageMsgs, latestStageMsg, stageOf, STAGES, canGoBackTo, type Stage,
  type Crew, type CrewEvent, type Member, type Meet,
} from "@/lib/crews";
import { openSafety } from "@/lib/safety";
import { FlagButton } from "@/components/safety/SafetySheet";
import { StageBackEditor, StageCard, StageStepper } from "@/components/crews/StageCards";
import { bidiIsolate, whenText } from "@/lib/format";
import { asUser, CrewPic, StatusBadge, Hint } from "@/components/crews/CrewParts";
import { CrewInfo } from "@/components/crews/CrewInfo";
import { AddMembersCard, InviteCard } from "@/components/crews/CrewAdmin";
import { UserAvatar } from "@/components/social/UserAvatar";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { PlateImage } from "@/components/activity/PlateImage";
import { KindLabel } from "@/components/activity/KindLabel";
import ActivityMap from "@/components/map/ActivityMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchField } from "@/components/ui/search-field";
import { Text } from "@/components/ui/text";
import { EmptyState } from "@/components/ui/empty-state";
import { MuteButton, PushCard } from "@/components/notifs/NotifParts";
import { isMuted } from "@/lib/notifPrefs";
import { ActivityMini } from "@/components/activity/ActivityMini";
import { PickerField, CalendarCard, TimeWheelCard } from "@/components/crews/MeetPickers";

// One route for the crew: params { crewId } is its profile, { crewId, eventId, step } one activity's page.
export default function CrewScreen() {
  const t = useT();
  const c = crewById(S.params.crewId);
  if (!c) return <BackRow label={t.socialTab} trackAs="back" onPress={() => back("social")} />;
  const ev = S.params.eventId ? c.events.find(e => e.id === S.params.eventId) : null;
  if (ev) return <EventPage c={c} ev={ev} key={ev.id} />;
  // the crew opens on its chat; "details" is the profile with members, activities and admin tools
  return S.params.view === "details" ? <CrewProfile c={c} /> : <CrewChat c={c} />;
}

function BackRow({ trackAs, label, onPress, end }: { trackAs?: string; label: string; onPress: () => void; end?: ReactNode }) {
  const pal = usePal();
  return (
    <View className="flex-row items-center justify-between">
      <Pressable trackFrom="Crew" accessibilityRole="button" trackAs={trackAs} onPress={onPress} className="flex-row items-center gap-1 rounded-full py-1.5 pe-2 active:opacity-70">
        <Icon name={isRtl() ? "chevronBack" : "chevron"} color={pal.ink} />
        <Text weight="700">{label}</Text>
      </Pressable>
      {end}
    </View>
  );
}

const H = ({ children, quiet }: { children: ReactNode; quiet?: boolean }) =>
  <Text display weight="800" size={18} className={quiet ? "text-ink-soft" : undefined}>{children}</Text>;

function Tags({ m, c }: { m: Member; c: Crew }) {
  const t = useT();
  const tags = [isAdminId(c, m.id) && t.crAdmin, m.id === meId() && t.crMe].filter(Boolean) as string[];
  return <>{tags.map(x => <View key={x} className="rounded-full bg-accent px-2 py-px"><Text size={11.5} weight="700" className="text-primary">{x}</Text></View>)}</>;
}

function MemberRow({ m, c, end }: { m: Member; c: Crew; end?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-3 py-1.5">
      <UserAvatar u={asUser(m)} size={40} />
      <View className="flex-1">
        <View className="flex-row flex-wrap items-center gap-1.5"><Text weight="700">{m.name}</Text><Tags m={m} c={c} /></View>
        {m.username ? <Text size={12.5} className="text-ink-soft">@{m.username}</Text> : null}
      </View>
      {end}
    </View>
  );
}

function Stack({ ms, size = 24 }: { ms: Member[]; size?: number }) {
  return (
    <View className="flex-row">
      {ms.map((m, i) => <View key={m.id} style={{ marginStart: i ? -size * 0.3 : 0 }} className="rounded-full border-2 border-card"><UserAvatar u={asUser(m)} size={size} /></View>)}
    </View>
  );
}

// ---------------------------------------------------------------- the crew's chat (where a crew opens)
function CrewChat({ c }: { c: Crew }) {
  const t = useT(); const pal = usePal();
  const [text, setText] = useState("");
  const byId = Object.fromEntries(c.members.map(m => [m.id, m]));
  const send = () => { postCrewChat(c, text); setText(""); };
  const details = () => go("crew", { crewId: c.id, view: "details" });
  const active = c.events.filter(isActive);
  useEffect(() => { syncStages(c); }, [c.id]);
  const evById = Object.fromEntries(c.events.map(e => [e.id, e]));
  return (
    <View className="gap-4">
      <BackRow label={t.socialTab} trackAs="back" onPress={() => back("social")} end={<MuteButton room={c.id} />} />
      <Pressable trackFrom="Crew" accessibilityRole="button" accessibilityLabel={t.crDetails} trackAs="details" onPress={details}
        className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3 active:opacity-80">
        <CrewPic size={48} pic={c.pic} />
        <View className="flex-1">
          <Text display weight="800" size={19} numberOfLines={1}>{c.name}</Text>
          <Text size={13} numberOfLines={1} className="text-ink-soft">{t.crMembers(c.members.length)}{active.length ? ` · ${t.crActs(active.length)}` : ""} · {t.crDetails}</Text>
        </View>
        <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal["ink-faint"]} />
      </Pressable>
      <CrewInfo />
      {isMuted(c.id) ? <Hint icon="bellOff">{t.ntMuted}</Hint> : <PushCard />}
      <View className="min-h-[220px] gap-2.5 rounded-2xl bg-accent p-3">
        {c.chat.map((m, i) => {
          if ("kind" in m && m.kind === "stage") { const e = evById[m.eventId]; return e ? <StageCard key={m.id || i} c={c} ev={e} msg={m} /> : null; }
          if ("system" in m && m.system) return <Text key={i} size={12.5} className="text-center text-ink-soft">{sysLine(m.text)}</Text>;
          if (S.blocked.has(m.from as string)) return null;
          const mine = m.from === meId();
          const who = byId[m.from as string] || { id: m.from as string, name: "?", username: "", avatar_url: null };
          return (
            <View key={i} className={"flex-row items-end gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {mine ? null : <UserAvatar u={asUser(who)} size={26} />}
              <View className={"max-w-[82%] gap-1 rounded-2xl px-3 py-2 " + (mine ? "bg-primary" : "border border-border bg-card")}>
                {mine ? null : <Text size={12} weight="700" className="text-ink-soft">{who.name}{isAdminId(c, who.id) ? ` · ${t.crAdmin}` : ""}</Text>}
                {"activityId" in m && m.activityId && activityById(m.activityId) ? <View style={{ minWidth: 220 }}><ActivityMini a={activityById(m.activityId)} /></View> : null}
                {(m as { text: string }).text ? <Text className={mine ? "text-primary-foreground" : undefined}>{(m as { text: string }).text}</Text> : null}
                <View className="flex-row items-center gap-2">
                  <Text size={11} className={mine ? "text-primary-foreground opacity-80" : "text-ink-faint"}>{clockText(m.at)}</Text>
                  {mine || !(m as any).id ? null : <FlagButton size={12} target={{ kind: "crew_message", ref: (m as any).id, userId: who.id, name: who.name }} />}
                </View>
              </View>
            </View>
          );
        })}
      </View>
      <View className="flex-row items-center gap-2">
        <Input value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" maxLength={300} placeholder={t.crCrewMessagePh} className="min-h-11 flex-1" />
        <Pressable trackFrom="Crew" accessibilityRole="button" accessibilityLabel={t.crSend} trackAs="chat_send" onPress={send} className="size-11 items-center justify-center rounded-full bg-primary active:opacity-80">
          <Icon name="send" size={18} color={pal["accent-ink"]} />
        </Pressable>
      </View>
      {active.length > 0 && (
        <View className="gap-2">
          <Text display weight="800" size={16}>{t.crRunning}</Text>
          {active.map(ev => <EventCard key={ev.id} c={c} ev={ev} />)}
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- the crew's profile
function CrewProfile({ c }: { c: Crew }) {
  const t = useT(); const pal = usePal();
  const [confirm, setConfirm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(c.name);
  const admin = isAdmin(c);
  // the picture comes from the photo library; kept small so it can live with the crew on this device
  const pickPic = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted && Platform.OS !== "web") { showNotice({ title: t.crNoGallery }); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.3, allowsEditing: true, aspect: [1, 1], base64: true });
      const a = res.canceled ? null : res.assets?.[0];
      if (!a) return;
      if (a.base64) setCrewPic(c, `data:${a.mimeType || "image/jpeg"};base64,${a.base64}`);
      else if (a.uri.startsWith("data:")) setCrewPic(c, a.uri);
      else showNotice({ title: t.crBadPic });
    } catch { showNotice({ title: t.crBadPic }); }
  };
  const saveName = () => { if (name.trim()) renameCrew(c, name); else setName(c.name); };
  const active = c.events.filter(isActive);
  const cancelled = c.events.filter(e => status(e) === "cancelled");
  const ended = c.events.filter(e => status(e) !== "cancelled" && !isActive(e));
  const open = () => { const ev = newEvent(c); go("crew", { crewId: c.id, eventId: ev.id }); };
  const others = c.members.filter(m => m.id !== meId());
  return (
    <View className="gap-6">
      <BackRow label={t.crChat} trackAs="details_back" onPress={() => back("social")} end={
        <View className="flex-row items-center gap-2">
          {admin ? (
            <Pressable trackFrom="Crew" accessibilityRole="button" accessibilityState={{ selected: editing }} trackAs="details_edit" onPress={() => { if (editing) saveName(); setEditing(!editing); setPicked(null); setRemoving(false); setAdding(false); }}
              className={"h-9 flex-row items-center gap-1.5 rounded-full px-3.5 active:opacity-80 " + (editing ? "bg-primary" : "border border-border")}>
              <Icon name={editing ? "check" : "pencil"} size={15} color={editing ? pal["accent-ink"] : pal.ink} strokeWidth={2.2} />
              <Text weight="700" size={13.5} className={editing ? "text-primary-foreground" : undefined}>{editing ? t.crDone : t.crEdit}</Text>
            </Pressable>) : null}
        <Pressable trackFrom="Crew" accessibilityRole="button" accessibilityLabel={t.crLeaveCrew} trackAs="details_leave" onPress={() => setConfirm(true)}
          className="size-9 items-center justify-center rounded-full border border-border active:bg-accent"><Icon name="x" size={17} color={pal["ink-soft"]} /></Pressable>
        </View>} />

      {confirm && (
        <View accessibilityRole="alert" className="gap-3 rounded-2xl border border-border bg-card p-4">
          <Text display weight="800" size={18}>{t.crLeaveAsk(bidiIsolate(c.name))}</Text>
          <Text className="text-ink-soft">{t.crLeaveBody}{isAdmin(c) && c.admins.length === 1 && others.length ? ` ${t.crAdminPasses(bidiIsolate(others[0].name))}` : ""}</Text>
          <View className="flex-row gap-2">
            <Button trackFrom="Crew" variant="destructive" label={t.crLeave} className="flex-1" trackAs="leave_confirm" onPress={() => { leaveCrew(c); goRoot("social"); }} />
            <Button trackFrom="Crew" variant="outline" label={t.crCancel} className="flex-1" trackAs="leave_cancel" onPress={() => setConfirm(false)} />
          </View>
        </View>
      )}

      <View className="items-center gap-2">
        <CrewPic size={84} pic={c.pic} />
        {editing ? (
          <View className="flex-row items-center gap-2">
            <Button trackFrom="Crew" variant="outline" size="sm" label={c.pic ? t.crChangePic : t.crPickPic} trackAs="details_picture" onPress={pickPic} />
            {c.pic ? <Button trackFrom="Crew" variant="outline" size="sm" label={t.crRemove} trackAs="details_picture_remove" onPress={() => setCrewPic(c, null)} /> : null}
          </View>
        ) : null}
        {editing ? (
          <View className="w-full gap-1.5">
            <Text weight="700" size={13} className="text-ink-soft">{t.crCrewName}</Text>
            <Input value={name} onChangeText={setName} onBlur={saveName} onSubmitEditing={saveName} maxLength={30} className="min-h-11" />
          </View>
        ) : <Text display weight="800" size={28} className="text-center">{c.name}</Text>}
        <Text className="text-ink-soft">{t.crMembers(c.members.length)} · {t.crActsOn(active.length)}</Text>
      </View>

      <View className="gap-1">
        <H>{t.crMembersTitle}</H>
        {c.members.map(m => {
          const manage = admin && editing && m.id !== meId() && m.id !== c.adminId;
          const on = picked === m.id;
          const isAd = isAdminId(c, m.id);
          return (
            <View key={m.id} className={on ? "my-0.5 rounded-2xl border border-primary bg-accent px-2" : ""}>
              {manage ? (
                <Pressable trackFrom="Crew" accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityHint={t.crManageHint}
                  trackAs="details_member" onPress={() => { setPicked(on ? null : m.id); setRemoving(false); }} className="active:opacity-70">
                  <MemberRow m={m} c={c} end={<Icon name={on ? "caretDown" : isRtl() ? "chevronBack" : "chevron"} size={16} color={pal["ink-faint"]} />} />
                </Pressable>
              ) : <MemberRow m={m} c={c} />}
              {on && manage && (
                <View className="gap-2 pb-2.5">
                  {removing ? (
                    <View className="gap-2 rounded-xl bg-card p-2.5">
                      <Text size={13.5}>{t.crRemoveAsk(bidiIsolate(m.name))}</Text>
                      <View className="flex-row gap-2">
                        <Button trackFrom="Crew" size="sm" className="flex-1" variant="destructive" label={t.crRemove} trackAs="member_remove_confirm" onPress={() => { removeMember(c, m.id); setPicked(null); setRemoving(false); }} />
                        <Button trackFrom="Crew" size="sm" className="flex-1" variant="outline" label={t.crCancel} trackAs="member_remove_cancel" onPress={() => setRemoving(false)} />
                      </View>
                    </View>
                  ) : (
                    <View className="flex-row gap-2">
                      <Button trackFrom="Crew" size="sm" className="flex-1" variant="outline" label={isAd ? t.crUnadmin : t.crMakeAdmin} trackAs={isAd ? "member_remove_admin" : "member_make_admin"} onPress={() => { setAdmin(c, m.id, !isAd); setPicked(null); }} />
                      <Button trackFrom="Crew" size="sm" className="flex-1" variant="outline" label={t.crRemoveFrom} labelClassName="text-destructive" trackAs="member_remove" onPress={() => setRemoving(true)} />
                    </View>
                  )}
                </View>)}
            </View>
          );
        })}
        {(c.invited || []).length ? <>
          <Text weight="700" size={13} className="mt-2 text-ink-soft">{t.crWaiting}</Text>
          {(c.invited || []).map(m => (
            <View key={m.id} style={{ opacity: .7 }}>
              <MemberRow m={m} c={c} end={admin && editing
                ? <Button trackFrom="Crew" size="sm" variant="outline" label={t.crCancelInvite} trackAs="invite_cancel" onPress={() => cancelCrewInvite(c, m.id)} />
                : <Icon name="hourglass" size={16} color={pal["ink-faint"]} />} />
            </View>))}
        </> : null}
        {admin && editing && !adding ? <Button trackFrom="Crew" variant="outline" label={t.crAddFriends} trackAs="details_add_members" onPress={() => setAdding(true)} className="mt-2"><Icon name="userPlus" size={16} color={pal.ink} /></Button> : null}
      </View>
      {admin && editing && adding ? <AddMembersCard c={c} onDone={() => setAdding(false)} /> : null}
      {admin && editing ? <InviteCard c={c} /> : null}
      {c.adminId !== meId() ? (
        <Pressable trackFrom="Crew" accessibilityRole="button" trackAs="crew_report" onPress={() => openSafety({ kind: "crew", ref: c.id, name: c.name })} className="min-h-9 flex-row items-center gap-1.5 self-start active:opacity-70">
          <Icon name="flag" size={14} color={pal["ink-faint"]} /><Text size={13} className="text-ink-soft">{t.sfReportCrew}</Text>
        </Pressable>) : null}

      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <H>{t.crUpcoming}</H>
          {isAdmin(c) && active.length ? <Button trackFrom="Crew" size="sm" variant="outline" label={t.crNewActivity} trackAs="new_activity" onPress={open}><Icon name="plus" size={15} color={pal.ink} /></Button> : null}
        </View>
        {active.length ? active.map(ev => <EventCard key={ev.id} c={c} ev={ev} />)
          : <EmptyState card scene="crewEmpty" height={90} title={t.crEmptyTitle} body={t.crEmptyBody}>
              {isAdmin(c) ? <Button trackFrom="Crew" label={t.crFirstActivity} trackAs="first_activity" onPress={open}><Icon name="plus" size={16} color={pal["accent-ink"]} /></Button> : null}
            </EmptyState>}
      </View>

      {ended.length > 0 && (
        <View className="gap-3">
          <H quiet>{t.crEnded}</H>
          {ended.map(ev => <EventCard key={ev.id} c={c} ev={ev} />)}
        </View>
      )}

      {cancelled.length > 0 && (
        <View className="gap-3">
          <H quiet>{t.crCancelledTitle}</H>
          <Hint>{t.crCancelledHint}</Hint>
          {cancelled.map(ev => <EventCard key={ev.id} c={c} ev={ev} />)}
        </View>
      )}
    </View>
  );
}

function EventCard({ c, ev }: { c: Crew; ev: CrewEvent }) {
  const t = useT(); const pal = usePal();
  const a = eventActivity(ev);
  const n = counts(ev);
  const coming = c.members.filter(m => ev.rsvp[m.id] === "yes" || ev.rsvp[m.id] === "maybe");
  return (
    <Pressable trackFrom="Crew" accessibilityRole="button" trackAs="event_open" onPress={() => go("crew", { crewId: c.id, eventId: ev.id })}
      className={"flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3 active:opacity-80 " + (status(ev) === "cancelled" ? "opacity-70" : "")}>
      {a ? <PlateImage a={a} style={{ width: 64, height: 64, borderRadius: 12 }} />
        : <View className="size-16 items-center justify-center rounded-xl bg-accent"><Icon name="sparkle" size={26} color={pal.accent} /></View>}
      <View className="flex-1 gap-1">
        <StatusBadge ev={ev} />
        <Text weight="700" numberOfLines={1}>{eventTitle(ev)}</Text>
        <View className="flex-row items-center gap-1"><Icon name="clock" size={13} color={pal["ink-faint"]} /><Text size={12.5} numberOfLines={1} className="flex-1 text-ink-soft">{meetSet(ev) ? meetLine(ev) : t.crNoPlanYet}</Text></View>
        <View className="flex-row items-center gap-2"><Stack ms={coming.slice(0, 4)} size={20} />
          <Text size={12.5} className="text-ink-soft">{t.crComing(n.yes)}{n.maybe ? ` · ${t.crMaybeN(n.maybe)}` : ""}{n.none ? ` · ${t.crNoAnswerN(n.none)}` : ""}</Text></View>
      </View>
      <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal["ink-faint"]} />
    </Pressable>
  );
}

// ---------------------------------------------------------------- one activity's page
function EventPage({ c, ev }: { c: Crew; ev: CrewEvent }) {
  const t = useT(); const pal = usePal();
  const [chatOpen, setChatOpen] = useState(false);
  useEffect(() => { syncStages(c); }, [ev.id]);
  const editing = S.params.view === "meet" && isSender(ev) && (["poll", "meet"].includes(stageOf(ev)) || canGoBackTo(ev, "meet"));
  const backTo: Stage | null = S.params.view === "back" && canGoBackTo(ev, S.params.stage) ? S.params.stage : null;
  const latest = latestStageMsg(c, ev);
  return (
    <View className="gap-5">
      <BackRow label={c.name} trackAs="event_back" onPress={() => back("social")} />
      <View className="gap-1.5">
        <StatusBadge ev={ev} />
        <Text display weight="800" size={26}>{eventTitle(ev)}</Text>
        {meetSet(ev) ? <View className="flex-row items-center gap-1.5"><Icon name="clock" size={15} color={pal["ink-soft"]} /><Text className="text-ink-soft">{meetLine(ev)}</Text></View> : null}
      </View>
      {status(ev) === "cancelled" && (
        <View className="flex-row items-start gap-2 rounded-xl bg-secondary p-3">
          <Icon name="x" size={16} color={pal.danger} />
          <Text size={13.5} className="flex-1">{t.crCancelledBox}</Text>
        </View>
      )}
      {ev.activityId ? <StageStepper ev={ev} /> : null}
      {!ev.activityId ? <StepActivity c={c} ev={ev} />
        : editing ? <StepMeet c={c} ev={ev} />
        : backTo ? <StageBackEditor c={c} ev={ev} stage={backTo} />
        : latest ? <StageCard c={c} ev={ev} msg={latest} /> : null}
      {ev.activityId ? (
        <View className="gap-3">
          <Pressable trackFrom="Crew" accessibilityRole="button" accessibilityState={{ expanded: chatOpen }} trackAs="event_chat_toggle" onPress={() => setChatOpen(o => !o)}
            className="flex-row items-center gap-2 self-start rounded-full border border-border px-3.5 active:opacity-80" style={{ height: 38 }}>
            <Icon name="send" size={15} color={pal.ink} /><Text weight="700" size={13.5}>{chatOpen ? t.crHideChat : t.crShowChat}</Text>
          </Pressable>
          {chatOpen ? <StepChat c={c} ev={ev} /> : null}
        </View>) : null}
    </View>
  );
}

function ActMini({ a, end }: { a: any; end?: ReactNode }) {
  const S_ = useApp(); const pal = usePal();
  const when = whenText(a, S_.lang);
  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-2.5">
      <PlateImage a={a} style={{ width: 64, height: 64, borderRadius: 12 }} />
      <View className="flex-1 gap-0.5">
        <KindLabel a={a} />
        <Text weight="700" numberOfLines={1}>{a.title}</Text>
        <View className="flex-row items-center gap-1"><Icon name="calendar" size={13} color={pal["ink-faint"]} /><Text size={12.5} numberOfLines={1} className="flex-1 text-ink-soft">{when.main}</Text></View>
        <View className="flex-row items-center gap-1"><Icon name="pin" size={13} color={pal["ink-faint"]} /><Text size={12.5} numberOfLines={1} className="flex-1 text-ink-soft">{a.neighborhood || a.location_name || ""}</Text></View>
      </View>
      {end}
    </View>
  );
}

function StepActivity({ c, ev }: { c: Crew; ev: CrewEvent }) {
  const t = useT(); const pal = usePal();
  const [q, setQ] = useState("");
  const a = eventActivity(ev);
  const admin = isAdmin(c);
  if (a) {
    return (
      <View className="gap-3">
        <H>{t.crChosen}</H>
        <ActMini a={a} />
      </View>
    );
  }
  if (!admin) return <Hint>{t.crAdminPicking}</Hint>;
  const term = q.trim();
  const pool = S.activities.filter(x => !term || (x.title || "").includes(term) || (x.neighborhood || "").includes(term));
  const list = pool.slice().sort((x, y) => (S.favoriteIds.has(y.id) ? 1 : 0) - (S.favoriteIds.has(x.id) ? 1 : 0)).slice(0, 8);
  return (
    <View className="gap-3">
      <H>{t.crWhatDo}</H>
      <Hint>{t.crPickHint}</Hint>
      <SearchField value={q} onChangeText={setQ} placeholder={t.crSearchActivity} />
      {list.length ? list.map(x => (
        <Pressable trackFrom="Crew" key={x.id} accessibilityRole="button" trackAs="event_pick_activity" onPress={() => updateEvent(ev, { activityId: x.id })} className="active:opacity-80">
          <ActMini a={x} end={S.favoriteIds.has(x.id) ? <Icon name="heart" size={18} color={pal.stamp} /> : null} />
        </Pressable>)) : <Hint>{t.crNoActivity}</Hint>}
    </View>
  );
}

const TIMES = ["16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"];

function Chip({ trackAs, on, label, onPress, small }: { trackAs?: string; on: boolean; label: string; onPress: () => void; small?: boolean }) {
  return (
    <Pressable trackFrom="Crew" accessibilityRole="button" accessibilityState={{ selected: on }} trackAs={trackAs} onPress={onPress}
      className={"rounded-full border " + (small ? "px-2.5 py-1 " : "px-3.5 py-1.5 ") + (on ? "border-primary bg-primary" : "border-border bg-card")}>
      <Text size={small ? 12 : 13} weight="700" className={on ? "text-primary-foreground" : "text-foreground"}>{label}</Text>
    </Pressable>
  );
}

/**
 * The sender's place-and-time editor. Edits stay a draft here until sent: nothing the gang sees changes before that.
 * Opened from a later stage (going back), sending it puts the gang back on תיאום.
 */
function StepMeet({ c, ev }: { c: Crew; ev: CrewEvent }) {
  const t = useT(); const pal = usePal();
  const admin = isSender(ev);
  const [m, setM] = useState<Meet>({ ...ev.meet });
  const set = (p: Partial<Meet>) => setM(x => ({ ...x, ...p }));
  const [picker, setPicker] = useState<"date" | "time" | null>(null);
  const toggle = (k: "date" | "time") => setPicker(p => (p === k ? null : k));
  const draft = { ...ev, meet: { ...m, place: m.place.trim() } };
  const returning = STAGES.indexOf(stageOf(ev)) > STAGES.indexOf("meet");
  const lastPlan = stageMsgs(c, ev.id).filter(x => x.stage === "meet" && x.meet).slice(-1)[0];
  const sent = !returning && !!lastPlan && latestStageMsg(c, ev) === lastPlan && [lastPlan.meet!.date, lastPlan.meet!.time, lastPlan.meet!.place, lastPlan.meet!.lat, lastPlan.meet!.lng].join("|") === meetSig(draft);
  const center = meetCenter(draft);
  const a = eventActivity(ev);
  const pins = [
    ...(a && a.lat != null && a.lng != null ? [{ key: "act", lat: a.lat, lng: a.lng, color: pal["ink-faint"] }] : []),
    ...(m.lat != null && m.lng != null ? [{ key: "meet", lat: m.lat, lng: m.lng, color: pal.accent }] : []),
  ];
  const send = () => {
    updateEvent(ev, { meet: draft.meet });
    publishMeet(ev);
    go("crew", { crewId: c.id }, { replace: true });
  };
  return (
    <View className="gap-4">
      <H>{t.crWhenWhere}</H>
      {returning ? <Hint icon="repeat">{t.crReturnHint}</Hint> : null}
      {admin && <>
        <View className="gap-2">
          <Text weight="700" size={13} className="text-ink-soft">{t.crDay}</Text>
          <PickerField icon="calendar" label={t.crPickDay} value={dayText(m.date)} open={picker === "date"} trackAs="meet_date_custom" onPress={() => toggle("date")} />
          {picker === "date" ? <CalendarCard value={m.date} onPick={iso => { set({ date: iso }); setPicker(null); }} /> : null}
          <View className="flex-row flex-wrap items-center gap-1.5">
            <Text size={12} className="text-ink-faint">{t.crIdeas}</Text>
            {[0, 1, 2, 3, 4, 5, 6].map(d => {
              const iso = isoDay(d);
              return <Chip small key={iso} on={m.date === iso} label={d === 0 ? t.crToday : d === 1 ? t.crTomorrow : weekdayText(iso)} trackAs="meet_date" onPress={() => { set({ date: iso }); setPicker(null); }} />;
            })}
          </View>
        </View>
        <View className="gap-2">
          <Text weight="700" size={13} className="text-ink-soft">{t.crTime}</Text>
          <PickerField icon="clock" label={t.crPickTime} value={m.time || "--:--"} open={picker === "time"} trackAs="meet_time_custom" onPress={() => toggle("time")} />
          {picker === "time" ? <TimeWheelCard value={m.time} onPick={x => { set({ time: x }); setPicker(null); }} /> : null}
          <View className="flex-row flex-wrap items-center gap-1.5">
            <Text size={12} className="text-ink-faint">{t.crIdeas}</Text>
            {TIMES.map(x => <Chip small key={x} on={m.time === x} label={x} trackAs="meet_time" onPress={() => { set({ time: x }); setPicker(null); }} />)}
          </View>
        </View>
        <View className="gap-1.5">
          <Text weight="700" size={13} className="text-ink-soft">{t.crPoint}</Text>
          <Input value={m.place} onChangeText={x => set({ place: x })} maxLength={40} placeholder={t.crPointPh} />
        </View>
        <Hint icon="pin">{t.crMapHint}</Hint>
      </>}
      <View className="h-[240px] overflow-hidden rounded-2xl border border-border">
        <ActivityMap pins={pins} fitPoints={[[center.lat, center.lng]]} fitKey={`meet-${ev.id}`} maxZoom={16} interactive
          onMapPress={admin ? (at) => { if (at) set({ lat: at.lat, lng: at.lng }); } : undefined} accessibilityLabel={t.crMapPick} />
      </View>
      {meetSet(draft) ? <View className="flex-row items-center gap-1.5"><Icon name="clock" size={15} color={pal.ink} /><Text weight="700">{t.crMeeting(meetLine(draft))}</Text></View> : null}
      {admin && <Button trackFrom="Crew" disabled={!meetSet(draft) || sent}
        label={sent ? t.crSentToCrew : returning ? t.crSendReturn : (ev.meetVersion || 0) > 0 ? t.crUpdateAll : t.crSendApprove}
        trackAs="meet_publish" onPress={send}>
        <Icon name={sent ? "check" : "send"} size={16} color={pal["accent-ink"]} /></Button>}
    </View>
  );
}

function StepChat({ c, ev }: { c: Crew; ev: CrewEvent }) {
  const t = useT(); const pal = usePal();
  const [text, setText] = useState("");
  const byId = Object.fromEntries(c.members.map(m => [m.id, m]));
  const send = () => { const v = text.trim(); if (!v) return; post(ev, { type: "text", from: meId(), text: v }); setText(""); };
  return (
    <View className="gap-3">
      <Hint icon="lock">{t.crCrewPrivate}</Hint>
      <View className="gap-2.5 rounded-2xl bg-accent p-3">
        {ev.chat.map((m, i) => {
          if (m.type === "system") return <Text key={i} size={12.5} className="text-center text-ink-soft">{sysLine(m.text)}</Text>;
          if (S.blocked.has(m.from)) return null;
          const who = byId[m.from] || { id: m.from, name: "?", username: "", avatar_url: null };
          if (m.type === "rsvp") return <Text key={i} size={12.5} className="text-center text-ink-soft">{bidiIsolate(who.name)}: {t.crRsvp[m.value]}</Text>;
          const mine = m.from === meId();
          const a = m.type === "activity" ? eventActivity({ ...ev, activityId: m.activityId }) : null;
          return (
            <View key={i} className={"flex-row items-end gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {mine ? null : <UserAvatar u={asUser(who)} size={26} />}
              <View className={"max-w-[82%] gap-1 rounded-2xl px-3 py-2 " + (mine ? "bg-primary" : "border border-border bg-card")}>
                {mine ? null : <Text size={12} weight="700" className="text-ink-soft">{who.name}{isAdminId(c, m.from) ? ` · ${t.crAdmin}` : ""}</Text>}
                {m.type === "text" ? <Text className={mine ? "text-primary-foreground" : undefined}>{m.text}</Text> : null}
                {m.type === "activity" ? <>
                  <Text weight="700" className={mine ? "text-primary-foreground" : undefined}>{t.crOurActivity}</Text>
                  {a ? <ActMini a={a} /> : null}
                </> : null}
                {m.type === "meet" ? <>
                  <Text weight="700" className={mine ? "text-primary-foreground" : undefined}>{t.crMeeting(meetMsgLine(m))}</Text>
                  <Pressable trackFrom="Crew" trackAs="who_is_coming" onPress={() => {}}><Text weight="700" size={13} className={mine ? "text-primary-foreground underline" : "text-primary"}>{t.crWhoComing}</Text></Pressable>
                </> : null}
                <View className="flex-row items-center gap-2">
                  <Text size={11} className={mine ? "text-primary-foreground opacity-80" : "text-ink-faint"}>{clockText(m.at)}</Text>
                  {mine || !(m as any).id ? null : <FlagButton size={12} target={{ kind: "crew_message", ref: (m as any).id, userId: who.id, name: who.name }} />}
                </View>
              </View>
            </View>
          );
        })}
      </View>
      <View className="flex-row items-center gap-2">
        <Input value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" maxLength={300} placeholder={t.crCrewMessagePh} className="min-h-11 flex-1" />
        <Pressable trackFrom="Crew" accessibilityRole="button" accessibilityLabel={t.crSend} trackAs="event_chat_send" onPress={send} className="size-11 items-center justify-center rounded-full bg-primary active:opacity-80">
          <Icon name="send" size={18} color={pal["accent-ink"]} />
        </Pressable>
      </View>
    </View>
  );
}
