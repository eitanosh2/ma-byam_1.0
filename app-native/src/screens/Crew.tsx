import { useState, type ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { S, useApp, back, go, goRoot, isRtl, showNotice, activityById } from "@/lib/app";
import {
  crewById, postCrewChat, renameCrew, setCrewPic, isAdmin, isAdminId, removeMember, cancelCrewInvite, setAdmin, meId, newEvent, leaveCrew, status, counts, eventActivity, eventTitle, meetSet, meetLine, meetSig,
  meetCenter, stepDone, actsText, answer, post, updateEvent, isoDay, dayText, STEPS, RSVP_LABEL,
  type Crew, type CrewEvent, type Member, type Step, type Rsvp,
} from "@/lib/crews";
import { whenText } from "@/lib/format";
import { asUser, CrewPic, StatusBadge, Hint } from "@/components/crews/CrewParts";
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
import { ActivityMini } from "@/components/activity/ActivityMini";

// One route for the crew: params { crewId } is its profile, { crewId, eventId, step } one activity's page.
export default function CrewScreen() {
  useApp();
  const c = crewById(S.params.crewId);
  if (!c) return <BackRow label="חברתי" onPress={() => back("social")} />;
  const ev = S.params.eventId ? c.events.find(e => e.id === S.params.eventId) : null;
  if (ev) return <EventPage c={c} ev={ev} key={ev.id} />;
  // the crew opens on its chat; "details" is the profile with members, activities and admin tools
  return S.params.view === "details" ? <CrewProfile c={c} /> : <CrewChat c={c} />;
}

function BackRow({ label, onPress, end }: { label: string; onPress: () => void; end?: ReactNode }) {
  const pal = usePal();
  return (
    <View className="flex-row items-center justify-between">
      <Pressable accessibilityRole="button" onPress={onPress} className="flex-row items-center gap-1 rounded-full py-1.5 pe-2 active:opacity-70">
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
  const tags = [isAdminId(c, m.id) && "ניהול", m.id === meId() && "אני"].filter(Boolean) as string[];
  return <>{tags.map(t => <View key={t} className="rounded-full bg-accent px-2 py-px"><Text size={11.5} weight="700" className="text-primary">{t}</Text></View>)}</>;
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
  const pal = usePal();
  const [text, setText] = useState("");
  const byId = Object.fromEntries(c.members.map(m => [m.id, m]));
  const send = () => { postCrewChat(c, text); setText(""); };
  const time = (at: number) => new Date(at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  const details = () => go("crew", { crewId: c.id, view: "details" });
  const active = c.events.filter(e => status(e) !== "cancelled");
  return (
    <View className="gap-4">
      <BackRow label="חברתי" onPress={() => back("social")} />
      <Pressable accessibilityRole="button" accessibilityLabel="פרטי החבורה" onPress={details}
        className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3 active:opacity-80">
        <CrewPic size={48} pic={c.pic} />
        <View className="flex-1">
          <Text display weight="800" size={19} numberOfLines={1}>{c.name}</Text>
          <Text size={13} numberOfLines={1} className="text-ink-soft">{c.members.length} חברים{active.length ? ` · ${actsText(active.length)}` : ""} · פרטי החבורה</Text>
        </View>
        <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal["ink-faint"]} />
      </Pressable>
      <Hint icon="lock">רק חברי החבורה רואים את הצ׳אט.</Hint>
      <View className="min-h-[220px] gap-2.5 rounded-2xl bg-accent p-3">
        {c.chat.map((m, i) => {
          if ("system" in m && m.system) return <Text key={i} size={12.5} className="text-center text-ink-soft">{m.text}</Text>;
          const mine = m.from === meId();
          const who = byId[m.from as string] || { id: m.from as string, name: "?", username: "", avatar_url: null };
          return (
            <View key={i} className={"flex-row items-end gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {mine ? null : <UserAvatar u={asUser(who)} size={26} />}
              <View className={"max-w-[82%] gap-1 rounded-2xl px-3 py-2 " + (mine ? "bg-primary" : "border border-border bg-card")}>
                {mine ? null : <Text size={12} weight="700" className="text-ink-soft">{who.name}{isAdminId(c, who.id) ? " · ניהול" : ""}</Text>}
                {"activityId" in m && m.activityId && activityById(m.activityId) ? <View style={{ minWidth: 220 }}><ActivityMini a={activityById(m.activityId)} /></View> : null}
                {m.text ? <Text className={mine ? "text-primary-foreground" : undefined}>{m.text}</Text> : null}
                <Text size={11} className={mine ? "text-primary-foreground opacity-80" : "text-ink-faint"}>{time(m.at)}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <View className="flex-row items-center gap-2">
        <Input value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" maxLength={300} placeholder="הודעה לחבורה…" className="min-h-11 flex-1" />
        <Pressable accessibilityRole="button" accessibilityLabel="שליחה" onPress={send} className="size-11 items-center justify-center rounded-full bg-primary active:opacity-80">
          <Icon name="send" size={18} color={pal["accent-ink"]} />
        </Pressable>
      </View>
      {active.length > 0 && (
        <View className="gap-2">
          <Text display weight="800" size={16}>פעילויות פועלות</Text>
          {active.map(ev => <EventCard key={ev.id} c={c} ev={ev} />)}
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- the crew's profile
function CrewProfile({ c }: { c: Crew }) {
  const pal = usePal();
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
      if (!perm.granted && Platform.OS !== "web") { showNotice({ title: "אין הרשאה לגלריה" }); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.3, allowsEditing: true, aspect: [1, 1], base64: true });
      const a = res.canceled ? null : res.assets?.[0];
      if (!a) return;
      if (a.base64) setCrewPic(c, `data:${a.mimeType || "image/jpeg"};base64,${a.base64}`);
      else if (a.uri.startsWith("data:")) setCrewPic(c, a.uri);
      else showNotice({ title: "אי אפשר להשתמש בתמונה הזאת" });
    } catch { showNotice({ title: "אי אפשר להשתמש בתמונה הזאת" }); }
  };
  const saveName = () => { if (name.trim()) renameCrew(c, name); else setName(c.name); };
  const active = c.events.filter(e => status(e) !== "cancelled");
  const cancelled = c.events.filter(e => status(e) === "cancelled");
  const open = () => { const ev = newEvent(c); go("crew", { crewId: c.id, eventId: ev.id, step: "activity" }); };
  const others = c.members.filter(m => m.id !== meId());
  return (
    <View className="gap-6">
      <BackRow label="צ׳אט" onPress={() => back("social")} end={
        <View className="flex-row items-center gap-2">
          {admin ? (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: editing }} onPress={() => { if (editing) saveName(); setEditing(!editing); setPicked(null); setRemoving(false); setAdding(false); }}
              className={"h-9 flex-row items-center gap-1.5 rounded-full px-3.5 active:opacity-80 " + (editing ? "bg-primary" : "border border-border")}>
              <Icon name={editing ? "check" : "pencil"} size={15} color={editing ? pal["accent-ink"] : pal.ink} strokeWidth={2.2} />
              <Text weight="700" size={13.5} className={editing ? "text-primary-foreground" : undefined}>{editing ? "סיום" : "עריכה"}</Text>
            </Pressable>) : null}
        <Pressable accessibilityRole="button" accessibilityLabel="עזיבת החבורה" onPress={() => setConfirm(true)}
          className="size-9 items-center justify-center rounded-full border border-border active:bg-accent"><Icon name="x" size={17} color={pal["ink-soft"]} /></Pressable>
        </View>} />

      {confirm && (
        <View accessibilityRole="alert" className="gap-3 rounded-2xl border border-border bg-card p-4">
          <Text display weight="800" size={18}>לעזוב את "{c.name}"?</Text>
          <Text className="text-ink-soft">לא תראו יותר את הפעילויות והצ׳אט של החבורה, ואפשר לחזור רק אם מישהו יצרף אתכם שוב.{isAdmin(c) && c.admins.length === 1 && others.length ? ` הניהול יעבור ל${others[0].name}.` : ""}</Text>
          <View className="flex-row gap-2">
            <Button variant="destructive" label="עזיבה" className="flex-1" onPress={() => { leaveCrew(c); goRoot("social"); }} />
            <Button variant="outline" label="ביטול" className="flex-1" onPress={() => setConfirm(false)} />
          </View>
        </View>
      )}

      <View className="items-center gap-2">
        <CrewPic size={84} pic={c.pic} />
        {editing ? (
          <View className="flex-row items-center gap-2">
            <Button variant="outline" size="sm" label={c.pic ? "החלפת תמונה" : "בחירת תמונה מהגלריה"} onPress={pickPic} />
            {c.pic ? <Button variant="outline" size="sm" label="הסרה" onPress={() => setCrewPic(c, null)} /> : null}
          </View>
        ) : null}
        {editing ? (
          <View className="w-full gap-1.5">
            <Text weight="700" size={13} className="text-ink-soft">שם החבורה</Text>
            <Input value={name} onChangeText={setName} onBlur={saveName} onSubmitEditing={saveName} maxLength={30} className="min-h-11" />
          </View>
        ) : <Text display weight="800" size={28} className="text-center">{c.name}</Text>}
        <Text className="text-ink-soft">{c.members.length} חברים · {actsText(active.length, " פועלת")}</Text>
      </View>

      <View className="gap-1">
        <H>חברי החבורה</H>
        {c.members.map(m => {
          const manage = admin && editing && m.id !== meId() && m.id !== c.adminId;
          const on = picked === m.id;
          const isAd = isAdminId(c, m.id);
          return (
            <View key={m.id} className={on ? "my-0.5 rounded-2xl border border-primary bg-accent px-2" : ""}>
              {manage ? (
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityHint="אפשרויות ניהול"
                  onPress={() => { setPicked(on ? null : m.id); setRemoving(false); }} className="active:opacity-70">
                  <MemberRow m={m} c={c} end={<Icon name={on ? "caretDown" : isRtl() ? "chevronBack" : "chevron"} size={16} color={pal["ink-faint"]} />} />
                </Pressable>
              ) : <MemberRow m={m} c={c} />}
              {on && manage && (
                <View className="gap-2 pb-2.5">
                  {removing ? (
                    <View className="gap-2 rounded-xl bg-card p-2.5">
                      <Text size={13.5}>להסיר את {m.name} מהחבורה?</Text>
                      <View className="flex-row gap-2">
                        <Button size="sm" className="flex-1" variant="destructive" label="הסרה" onPress={() => { removeMember(c, m.id); setPicked(null); setRemoving(false); }} />
                        <Button size="sm" className="flex-1" variant="outline" label="ביטול" onPress={() => setRemoving(false)} />
                      </View>
                    </View>
                  ) : (
                    <View className="flex-row gap-2">
                      <Button size="sm" className="flex-1" variant="outline" label={isAd ? "הסרת ניהול" : "הפיכה למנהל"} onPress={() => { setAdmin(c, m.id, !isAd); setPicked(null); }} />
                      <Button size="sm" className="flex-1" variant="outline" label="הסרה מהחבורה" labelClassName="text-destructive" onPress={() => setRemoving(true)} />
                    </View>
                  )}
                </View>)}
            </View>
          );
        })}
        {(c.invited || []).length ? <>
          <Text weight="700" size={13} className="mt-2 text-ink-soft">מחכים לאישור</Text>
          {(c.invited || []).map(m => (
            <View key={m.id} style={{ opacity: .7 }}>
              <MemberRow m={m} c={c} end={admin && editing
                ? <Button size="sm" variant="outline" label="ביטול הזמנה" onPress={() => cancelCrewInvite(c, m.id)} />
                : <Icon name="hourglass" size={16} color={pal["ink-faint"]} />} />
            </View>))}
        </> : null}
        {admin && editing && !adding ? <Button variant="outline" label="הוספת חברים" onPress={() => setAdding(true)} className="mt-2"><Icon name="userPlus" size={16} color={pal.ink} /></Button> : null}
      </View>
      {admin && editing && adding ? <AddMembersCard c={c} onDone={() => setAdding(false)} /> : null}
      {admin && editing ? <InviteCard c={c} /> : null}

      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <H>פעילויות קרובות</H>
          {isAdmin(c) && active.length ? <Button size="sm" variant="outline" label="פעילות חדשה" onPress={open}><Icon name="plus" size={15} color={pal.ink} /></Button> : null}
        </View>
        {active.length ? active.map(ev => <EventCard key={ev.id} c={c} ev={ev} />)
          : <EmptyState card scene="crewEmpty" height={90} title="השמיכה פרוסה, חסרה תוכנית" body="עוד אין פעילויות בחבורה.">
              {isAdmin(c) ? <Button label="יאללה, פעילות ראשונה" onPress={open}><Icon name="plus" size={16} color={pal["accent-ink"]} /></Button> : null}
            </EmptyState>}
      </View>

      {cancelled.length > 0 && (
        <View className="gap-3">
          <H quiet>בוטלו</H>
          <Hint>פעילות מתבטלת כשאף אחד לא ענה "אגיע" או "אולי". אם מישהו משנה תשובה, היא חוזרת.</Hint>
          {cancelled.map(ev => <EventCard key={ev.id} c={c} ev={ev} />)}
        </View>
      )}
    </View>
  );
}

function EventCard({ c, ev }: { c: Crew; ev: CrewEvent }) {
  const pal = usePal();
  const a = eventActivity(ev);
  const n = counts(ev);
  const coming = c.members.filter(m => ev.rsvp[m.id] === "yes" || ev.rsvp[m.id] === "maybe");
  return (
    <Pressable accessibilityRole="button" onPress={() => go("crew", { crewId: c.id, eventId: ev.id, step: ev.activityId ? "who" : "activity" })}
      className={"flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3 active:opacity-80 " + (status(ev) === "cancelled" ? "opacity-70" : "")}>
      {a ? <PlateImage a={a} style={{ width: 64, height: 64, borderRadius: 12 }} />
        : <View className="size-16 items-center justify-center rounded-xl bg-accent"><Icon name="sparkle" size={26} color={pal.accent} /></View>}
      <View className="flex-1 gap-1">
        <StatusBadge ev={ev} />
        <Text weight="700" numberOfLines={1}>{eventTitle(ev)}</Text>
        <View className="flex-row items-center gap-1"><Icon name="clock" size={13} color={pal["ink-faint"]} /><Text size={12.5} numberOfLines={1} className="flex-1 text-ink-soft">{meetSet(ev) ? meetLine(ev) : "עוד לא נקבעו שעה ומקום"}</Text></View>
        <View className="flex-row items-center gap-2"><Stack ms={coming.slice(0, 4)} size={20} />
          <Text size={12.5} className="text-ink-soft">{n.yes} מגיעים{n.maybe ? ` · ${n.maybe} אולי` : ""}{n.none ? ` · ${n.none} לא ענו` : ""}</Text></View>
      </View>
      <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal["ink-faint"]} />
    </Pressable>
  );
}

// ---------------------------------------------------------------- one activity's page
function EventPage({ c, ev }: { c: Crew; ev: CrewEvent }) {
  const pal = usePal();
  const step: Step = (S.params.step as Step) || (ev.activityId ? "who" : "activity");
  const setStep = (k: Step) => go("crew", { ...S.params, step: k }, { replace: true });
  const idx = STEPS.findIndex(s => s[0] === step);
  const next = STEPS[idx + 1];
  return (
    <View className="gap-5">
      <BackRow label={c.name} onPress={() => back("social")} />
      <View className="gap-1.5">
        <StatusBadge ev={ev} />
        <Text display weight="800" size={26}>{eventTitle(ev)}</Text>
        {meetSet(ev) ? <View className="flex-row items-center gap-1.5"><Icon name="clock" size={15} color={pal["ink-soft"]} /><Text className="text-ink-soft">{meetLine(ev)}</Text></View> : null}
      </View>
      {status(ev) === "cancelled" && (
        <View className="flex-row items-start gap-2 rounded-xl bg-secondary p-3">
          <Icon name="x" size={16} color={pal.danger} />
          <Text size={13.5} className="flex-1">הפעילות בוטלה: אף אחד לא ענה "אגיע" או "אולי". מספיקה תשובה אחת כדי לפתוח אותה מחדש.</Text>
        </View>
      )}

      <View accessibilityRole="tablist" className="flex-row gap-1.5">
        {STEPS.map(([k, label], i) => {
          const on = k === step, done = stepDone(ev, k);
          return (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setStep(k)}
              className={"flex-1 items-center gap-1 rounded-xl border py-2 " + (on ? "border-primary bg-accent" : "border-border bg-card")}>
              <View className={"size-6 items-center justify-center rounded-full " + (done ? "bg-primary" : on ? "border border-primary" : "bg-secondary")}>
                {done ? <Icon name="check" size={13} color={pal["accent-ink"]} strokeWidth={2.6} /> : <Text size={12} weight="700" className={on ? "text-primary" : "text-ink-soft"}>{i + 1}</Text>}
              </View>
              <Text size={12} weight={on ? "700" : "600"} numberOfLines={1} className={on ? "text-primary" : "text-ink-soft"}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {step === "activity" ? <StepActivity c={c} ev={ev} go={setStep} />
        : step === "who" ? <StepWho c={c} ev={ev} />
        : step === "meet" ? <StepMeet c={c} ev={ev} go={setStep} />
        : <StepChat c={c} ev={ev} go={setStep} />}

      {next ? <Button variant="outline" onPress={() => setStep(next[0])} label={`${stepDone(ev, step) ? "הבא" : "דילוג"}: ${next[1]}`}>
        </Button> : null}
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

function StepActivity({ c, ev, go: to }: { c: Crew; ev: CrewEvent; go: (s: Step) => void }) {
  const pal = usePal();
  const [q, setQ] = useState("");
  const a = eventActivity(ev);
  const admin = isAdmin(c);
  if (a) {
    const sent = ev.chat.some(m => m.type === "activity" && m.activityId === a.id);
    return (
      <View className="gap-3">
        <H>הפעילות שנבחרה</H>
        <ActMini a={a} />
        {admin && <View className="flex-row gap-2">
          <Button className="flex-1" disabled={sent} label={sent ? "נשלח לצ׳אט" : "שליחה לחבורה"}
            onPress={() => { post(ev, { type: "activity", from: meId(), activityId: a.id }); to("chat"); }}>
            <Icon name={sent ? "check" : "send"} size={16} color={pal["accent-ink"]} /></Button>
          <Button variant="outline" label="החלפה" onPress={() => updateEvent(ev, { activityId: null })} />
        </View>}
      </View>
    );
  }
  if (!admin) return <Hint>מנהל החבורה עוד לא בחר פעילות.</Hint>;
  const term = q.trim();
  const pool = S.activities.filter(x => !term || (x.title || "").includes(term) || (x.neighborhood || "").includes(term));
  const list = pool.slice().sort((x, y) => (S.favoriteIds.has(y.id) ? 1 : 0) - (S.favoriteIds.has(x.id) ? 1 : 0)).slice(0, 8);
  return (
    <View className="gap-3">
      <H>מה עושים?</H>
      <Hint>בחירת פעילות. מה ששמרת מופיע ראשון.</Hint>
      <SearchField value={q} onChangeText={setQ} placeholder="חיפוש פעילות…" />
      {list.length ? list.map(x => (
        <Pressable key={x.id} accessibilityRole="button" onPress={() => updateEvent(ev, { activityId: x.id })} className="active:opacity-80">
          <ActMini a={x} end={S.favoriteIds.has(x.id) ? <Icon name="heart" size={18} color={pal.accent} /> : null} />
        </Pressable>)) : <Hint>לא נמצאה פעילות.</Hint>}
    </View>
  );
}

function StepWho({ c, ev }: { c: Crew; ev: CrewEvent }) {
  const pal = usePal();
  const [nudged, setNudged] = useState<Set<string>>(new Set());
  const mine = ev.rsvp[meId()];
  const answered = c.members.filter(m => ev.rsvp[m.id] != null).length;
  const by = (k: Rsvp) => c.members.filter(m => (ev.rsvp[m.id] ?? null) === k);
  const coming = c.members.filter(m => ev.rsvp[m.id] === "yes" || ev.rsvp[m.id] === "maybe");
  const center = meetCenter(ev);
  const list = (k: Rsvp, title: string) => {
    const ms = by(k);
    if (!ms.length) return null;
    return (
      <View key={String(k)} className="gap-0.5">
        <Text display weight="700" size={15}>{title} <Text size={13} className="text-ink-soft">{ms.length}</Text></Text>
        {ms.map(m => <MemberRow key={m.id} m={m} c={c} end={k === null && isAdmin(c) && m.id !== meId()
          ? <Button size="sm" variant="outline" disabled={nudged.has(m.id)} label={nudged.has(m.id) ? "נשלחה" : "תזכורת"}
              onPress={() => { post(ev, { type: "text", from: meId(), text: `${m.name}, מגיעים?` }); setNudged(new Set(nudged).add(m.id)); }} /> : null} />)}
      </View>
    );
  };
  return (
    <View className="gap-4">
      <H>מי מגיע?</H>
      {meetSet(ev) ? <View className="flex-row items-center gap-1.5"><Icon name="clock" size={15} color={pal["ink-soft"]} /><Text className="text-ink-soft">{meetLine(ev)}</Text></View>
        : <Hint>עוד לא נקבעו שעה ומקום.</Hint>}

      {/* chat-style poll: one choice, the faces of whoever picked it, and a bar for its share of the answers */}
      <View accessibilityRole="radiogroup" className="gap-2 rounded-2xl border border-border bg-card p-4">
        <View className="flex-row items-center gap-1.5"><Icon name="users" size={17} color={pal.ink} /><Text display weight="800" size={16}>מגיעים?</Text></View>
        <Text size={12.5} className="text-ink-soft">בחירת תשובה אחת · אפשר לשנות</Text>
        {(["yes", "maybe", "no"] as const).map(k => {
          const who = by(k); const on = mine === k;
          const pct = answered ? Math.round(who.length / answered * 100) : 0;
          return (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => answer(ev, k)}
              className={"flex-row items-center gap-3 rounded-xl border px-3 py-2.5 " + (on ? "border-primary bg-accent" : "border-border")}>
              <View className={"size-6 items-center justify-center rounded-full border-2 " + (on ? "border-primary bg-primary" : "border-input")}>
                {on ? <Icon name="check" size={13} color={pal["accent-ink"]} strokeWidth={2.8} /> : null}
              </View>
              <View className="flex-1 gap-1.5">
                <View className="flex-row items-center gap-2">
                  <Text weight="700" className="flex-1">{RSVP_LABEL[k]}</Text>
                  <Stack ms={who.slice(0, 3)} size={20} />
                  <Text weight="700" size={13} className="text-ink-soft">{who.length}</Text>
                </View>
                <View className="h-1.5 overflow-hidden rounded-full bg-accent">
                  <View className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: k === "no" ? pal["ink-faint"] : pal.accent }} />
                </View>
              </View>
            </Pressable>
          );
        })}
        <Text size={12.5} className="text-ink-soft">{answered} מתוך {c.members.length} ענו</Text>
      </View>

      {/* bubbles sit on a ring around the meeting point, never anyone's real location */}
      <View className="h-[260px] overflow-hidden rounded-2xl border border-border">
        <ActivityMap pins={[{ key: "meet", lat: center.lat, lng: center.lng, color: pal.accent }]} fitPoints={[[center.lat, center.lng]]}
          fitKey={`who-${ev.id}-${center.lat}-${center.lng}`} maxZoom={16} interactive={false} accessibilityLabel="נקודת המפגש ומי מגיע" />
        <View pointerEvents="none" className="absolute inset-0">
          {coming.map((m, i) => {
            const ang = (i / coming.length) * Math.PI * 2 - Math.PI / 2;
            const k = ev.rsvp[m.id];
            return (
              <View key={m.id} className="absolute flex-row items-center gap-1.5 rounded-full border border-border bg-card py-1 pe-2.5 ps-1"
                style={{ left: "50%", top: "50%", transform: [{ translateX: Math.cos(ang) * 96 - 52 }, { translateY: Math.sin(ang) * 82 - 4 }],
                  shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 }}>
                <UserAvatar u={asUser(m)} size={22} />
                <Text size={12} weight="700" numberOfLines={1}>{m.name.length > 9 ? m.name.slice(0, 8) + "…" : m.name}</Text>
                <Text size={11.5} weight="700" style={{ color: k === "yes" ? pal.accent : pal["ink-soft"] }}>{k === "yes" ? "אגיע!" : "אולי…"}</Text>
              </View>
            );
          })}
        </View>
      </View>
      <Hint icon="lock">הבועות מראות מי אמר שיגיע, סביב נקודת המפגש. זה לא מיקום אמיתי של אף אחד.</Hint>

      {list("yes", "מגיעים")}{list("maybe", "אולי")}{list("no", "לא מגיעים")}{list(null, "עוד לא ענו")}
    </View>
  );
}

const TIMES = ["16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"];

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      className={"rounded-full border px-3.5 py-1.5 " + (on ? "border-primary bg-primary" : "border-border bg-card")}>
      <Text size={13} weight="700" className={on ? "text-primary-foreground" : "text-foreground"}>{label}</Text>
    </Pressable>
  );
}

function StepMeet({ c, ev, go: to }: { c: Crew; ev: CrewEvent; go: (s: Step) => void }) {
  const pal = usePal();
  const admin = isAdmin(c);
  const [place, setPlace] = useState(ev.meet.place);
  const sent = ev.chat.some(m => m.type === "meet" && m.sig === meetSig(ev));
  const center = meetCenter(ev);
  const a = eventActivity(ev);
  const pins = [
    ...(a && a.lat != null && a.lng != null ? [{ key: "act", lat: a.lat, lng: a.lng, color: pal["ink-faint"] }] : []),
    ...(ev.meet.lat != null && ev.meet.lng != null ? [{ key: "meet", lat: ev.meet.lat, lng: ev.meet.lng, color: pal.accent }] : []),
  ];
  return (
    <View className="gap-4">
      <H>מתי ואיפה נפגשים?</H>
      {admin && <>
        <View className="gap-2">
          <Text weight="700" size={13} className="text-ink-soft">יום</Text>
          <View className="flex-row flex-wrap gap-2">{[0, 1, 2, 3, 4, 5, 6].map(d => {
            const iso = isoDay(d);
            return <Chip key={iso} on={ev.meet.date === iso} label={d === 0 ? "היום" : d === 1 ? "מחר" : dayText(iso).split(",")[0]} onPress={() => updateEvent(ev, { meet: { date: iso } })} />;
          })}</View>
        </View>
        <View className="gap-2">
          <Text weight="700" size={13} className="text-ink-soft">שעה</Text>
          <View className="flex-row flex-wrap gap-2">{TIMES.map(t => <Chip key={t} on={ev.meet.time === t} label={t} onPress={() => updateEvent(ev, { meet: { time: t } })} />)}</View>
        </View>
        <View className="gap-1.5">
          <Text weight="700" size={13} className="text-ink-soft">נקודת מפגש</Text>
          <Input value={place} onChangeText={setPlace} onBlur={() => updateEvent(ev, { meet: { place: place.trim() } })}
            onSubmitEditing={() => updateEvent(ev, { meet: { place: place.trim() } })} maxLength={40} placeholder="למשל: ליד התחנה" />
        </View>
        <Hint icon="pin">לחיצה על המפה מסמנת את נקודת המפגש.</Hint>
      </>}
      <View className="h-[240px] overflow-hidden rounded-2xl border border-border">
        <ActivityMap pins={pins} fitPoints={[[center.lat, center.lng]]} fitKey={`meet-${ev.id}`} maxZoom={16} interactive
          onMapPress={admin ? (at) => { if (at) updateEvent(ev, { meet: { lat: at.lat, lng: at.lng } }); } : undefined} accessibilityLabel="מפה לבחירת נקודת מפגש" />
      </View>
      {meetSet(ev) ? <View className="flex-row items-center gap-1.5"><Icon name="clock" size={15} color={pal.ink} /><Text weight="700">נפגשים {meetLine(ev)}</Text></View> : null}
      {admin && <Button disabled={!meetSet(ev) || sent} label={sent ? "נשלח לצ׳אט" : "שליחה לחבורה"}
        onPress={() => { post(ev, { type: "meet", from: meId(), line: meetLine(ev), lat: ev.meet.lat, lng: ev.meet.lng, sig: meetSig(ev) }); to("chat"); }}>
        <Icon name={sent ? "check" : "send"} size={16} color={pal["accent-ink"]} /></Button>}
    </View>
  );
}

function StepChat({ c, ev, go: to }: { c: Crew; ev: CrewEvent; go: (s: Step) => void }) {
  const pal = usePal();
  const [text, setText] = useState("");
  const byId = Object.fromEntries(c.members.map(m => [m.id, m]));
  const send = () => { const v = text.trim(); if (!v) return; post(ev, { type: "text", from: meId(), text: v }); setText(""); };
  const time = (at: number) => new Date(at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  return (
    <View className="gap-3">
      <Hint icon="lock">רק חברי החבורה רואים את הצ׳אט.</Hint>
      <View className="gap-2.5 rounded-2xl bg-accent p-3">
        {ev.chat.map((m, i) => {
          if (m.type === "system") return <Text key={i} size={12.5} className="text-center text-ink-soft">{m.text}</Text>;
          const who = byId[m.from] || { id: m.from, name: "?", username: "", avatar_url: null };
          if (m.type === "rsvp") return <Text key={i} size={12.5} className="text-center text-ink-soft">{who.name}: {RSVP_LABEL[m.value]}</Text>;
          const mine = m.from === meId();
          const a = m.type === "activity" ? eventActivity({ ...ev, activityId: m.activityId }) : null;
          return (
            <View key={i} className={"flex-row items-end gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {mine ? null : <UserAvatar u={asUser(who)} size={26} />}
              <View className={"max-w-[82%] gap-1 rounded-2xl px-3 py-2 " + (mine ? "bg-primary" : "border border-border bg-card")}>
                {mine ? null : <Text size={12} weight="700" className="text-ink-soft">{who.name}{isAdminId(c, m.from) ? " · ניהול" : ""}</Text>}
                {m.type === "text" ? <Text className={mine ? "text-primary-foreground" : undefined}>{m.text}</Text> : null}
                {m.type === "activity" ? <>
                  <Text weight="700" className={mine ? "text-primary-foreground" : undefined}>הפעילות שלנו</Text>
                  {a ? <Pressable onPress={() => to("activity")}><ActMini a={a} /></Pressable> : null}
                </> : null}
                {m.type === "meet" ? <>
                  <Text weight="700" className={mine ? "text-primary-foreground" : undefined}>נפגשים {m.line}</Text>
                  <Pressable onPress={() => to("who")}><Text weight="700" size={13} className={mine ? "text-primary-foreground underline" : "text-primary"}>מי מגיע?</Text></Pressable>
                </> : null}
                <Text size={11} className={mine ? "text-primary-foreground opacity-80" : "text-ink-faint"}>{time(m.at)}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <View className="flex-row items-center gap-2">
        <Input value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" maxLength={300} placeholder="הודעה לחבורה…" className="min-h-11 flex-1" />
        <Pressable accessibilityRole="button" accessibilityLabel="שליחה" onPress={send} className="size-11 items-center justify-center rounded-full bg-primary active:opacity-80">
          <Icon name="send" size={18} color={pal["accent-ink"]} />
        </Pressable>
      </View>
    </View>
  );
}
