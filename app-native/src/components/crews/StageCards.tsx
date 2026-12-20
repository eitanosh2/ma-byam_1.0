import { useEffect, useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, back as navBack, go, isRtl, requestLocation } from "@/lib/app";
import {
  answer, answerMeet, attendees, canGoBackTo, canSkipTo, crewOf, goBackTo, skipTo, eventActivity, eventTitle, isSender, latestStageMsg, stageMsgs, meetCenter, meetLine, meId, shareLoc, startGo, startRate, stageOf,
  submitReview, RSVP_LABEL, MEET_LABEL, STAGES, type Crew, type CrewEvent, type Member, type MeetAns, type Rsvp, type Stage, type StageMsg,
} from "@/lib/crews";
import { googleDirectionsUrl, openUrl } from "@/lib/detail";
import { asUser } from "@/components/crews/CrewParts";
import { UserAvatar } from "@/components/social/UserAvatar";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { ActivityMini } from "@/components/activity/ActivityMini";
import ActivityMap from "@/components/map/ActivityMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

const STAGE_ICON: Record<Stage, string> = { poll: "users", meet: "clock", go: "pin", rate: "star" };
const STAGE_NAME: Record<Stage, string> = { poll: "הצבעה: מגיעים?", meet: "תיאום פגישה", go: "היום נפגשים", rate: "איך היה?" };
const moovitUrl = (lat: number, lng: number, name: string) => `https://moovitapp.com/?to=${encodeURIComponent(name)}&tll=${lat}_${lng}&lang=he`;
const nameOf = (c: Crew, id: string) => c.members.find(m => m.id === id)?.name || "?";

function Faces({ ms, size = 22 }: { ms: Member[]; size?: number }) {
  return (
    <View className="flex-row">
      {ms.slice(0, 4).map((m, i) => <View key={m.id} style={{ marginStart: i ? -size * 0.3 : 0 }} className="rounded-full border-2 border-card"><UserAvatar u={asUser(m)} size={size} /></View>)}
    </View>
  );
}

/** The sender's way back into a stage they passed: its editing view, which returns the gang to it only when confirmed there. */
export function openStageBack(c: Crew, ev: CrewEvent, k: Stage) {
  go("crew", k === "meet" ? { crewId: c.id, eventId: ev.id, view: "meet" } : { crewId: c.id, eventId: ev.id, view: "back", stage: k });
}

/** The four stages as a row: done in colour with a check, the current one outlined, the rest quiet. The sender can tap a done step to go back to it. */
export function StageStepper({ ev }: { ev: CrewEvent }) {
  const pal = usePal();
  const cur = STAGES.findIndex(s => s[0] === stageOf(ev));
  return (
    <View accessibilityRole="progressbar" className="flex-row gap-1.5">
      {STAGES.map(([k, label], i) => {
        const done = i < cur, on = i === cur;
        const canBack = done && canGoBackTo(ev, k);
        const canSkip = !done && !on && canSkipTo(ev, k);
        const go_ = () => {
          const c = crewOf(ev); if (!c) return;
          if (canBack) openStageBack(c, ev, k);
          else if (k === "meet") go("crew", { crewId: c.id, eventId: ev.id, view: "meet" });
          else skipTo(c, ev, k);
        };
        return (
          <Pressable trackFrom="StageCards" key={k} disabled={!canBack && !canSkip} accessibilityRole={canBack || canSkip ? "button" : undefined}
            accessibilityLabel={canBack ? `חזרה לשלב ${label}` : canSkip ? `דילוג לשלב ${label}` : label} trackAs={canBack ? "stage_back" : "stage_skip"} noTrack={!canBack && !canSkip} onPress={go_}
            className={"flex-1 items-center gap-1 rounded-xl border py-2 " + (on ? "border-primary bg-accent" : "border-border bg-card") + (canBack ? " active:opacity-70" : "")} style={{ opacity: !done && !on ? 0.6 : 1 }}>
            <View className={"size-6 items-center justify-center rounded-full " + (done ? "bg-primary" : on ? "border border-primary" : "bg-secondary")}>
              {done ? <Icon name="check" size={13} color={pal["accent-ink"]} strokeWidth={2.6} /> : <Icon name={STAGE_ICON[k]} size={13} color={on ? pal.accent : pal["ink-faint"]} />}
            </View>
            <Text size={12} weight={on ? "700" : "600"} numberOfLines={1} className={on ? "text-primary" : "text-ink-soft"}>{label}</Text>
            {canBack ? <Text size={10.5} className="text-ink-faint">חזרה</Text> : canSkip ? <Text size={10.5} className="text-ink-faint">דילוג</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Radio-style answer rows with the faces of whoever picked each one. */
function AnswerRows<K extends string>({ options, mine, who, onPick, total }: { options: readonly (readonly [K, string])[]; mine: K | null | undefined; who: (k: K) => Member[]; onPick?: (k: K) => void; total: number }) {
  const pal = usePal();
  return (
    <View accessibilityRole="radiogroup" className="gap-2">
      {options.map(([k, label]) => {
        const ms = who(k); const on = mine === k;
        const pct = total ? Math.round(ms.length / total * 100) : 0;
        return (
          <Pressable trackFrom="StageCards" key={k} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: !onPick }} disabled={!onPick} trackAs="vote_option" onPress={() => onPick?.(k)}
            className={"flex-row items-center gap-3 rounded-xl border px-3 py-2.5 " + (on ? "border-primary bg-accent" : "border-border bg-card")}>
            <View className={"size-6 items-center justify-center rounded-full border-2 " + (on ? "border-primary bg-primary" : "border-input")}>
              {on ? <Icon name="check" size={13} color={pal["accent-ink"]} strokeWidth={2.8} /> : null}
            </View>
            <View className="flex-1 gap-1.5">
              <View className="flex-row items-center gap-2">
                <Text weight="700" className="flex-1">{label}</Text>
                <Faces ms={ms} size={20} />
                <Text weight="700" size={13} className="text-ink-soft">{ms.length}</Text>
              </View>
              <View className="h-1.5 overflow-hidden rounded-full bg-accent"><View className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: pal.accent }} /></View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const POLL_OPTS = [["yes", RSVP_LABEL.yes], ["maybe", RSVP_LABEL.maybe], ["no", RSVP_LABEL.no]] as const;
const MEET_OPTS = [["ok", MEET_LABEL.ok], ["cancel", MEET_LABEL.cancel], ["bad", MEET_LABEL.bad]] as const;

function PollBody({ c, ev, live, snap }: { c: Crew; ev: CrewEvent; live: boolean; snap?: Record<string, Rsvp> }) {
  const pal = usePal();
  const rsvp = snap || ev.rsvp;
  const by = (k: Rsvp) => c.members.filter(m => (rsvp[m.id] ?? null) === k);
  const answered = c.members.filter(m => rsvp[m.id] != null).length;
  const a = eventActivity(ev);
  return (
    <View className="gap-3">
      {a ? <ActivityMini a={a} /> : null}
      <Text size={13} className="text-ink-soft">{live ? "מגיעים? בחירת תשובה אחת, אפשר לשנות." : "ההצבעה נסגרה"} · {answered} מתוך {c.members.length} ענו</Text>
      <AnswerRows options={POLL_OPTS} mine={rsvp[meId()] ?? null} who={k => by(k)} total={answered} onPick={live ? k => answer(ev, k) : undefined} />
      {live && isSender(ev) ? <Button trackFrom="StageCards" variant="outline" label="מעבר לתיאום פגישה" trackAs="go_to_meet" onPress={() => go("crew", { crewId: c.id, eventId: ev.id, view: "meet" })}><Icon name="clock" size={16} color={pal.ink} /></Button> : null}
    </View>
  );
}

function MeetBody({ c, ev, msg, live, snap }: { c: Crew; ev: CrewEvent; msg: StageMsg; live: boolean; snap?: Record<string, MeetAns | null> }) {
  const pal = usePal();
  const m = msg.meet;
  const ans = snap || ev.meetRsvp || {};
  const coming = c.members.filter(x => ev.rsvp[x.id] === "yes" || ev.rsvp[x.id] === "maybe" || ans[x.id] != null);
  const by = (k: MeetAns) => c.members.filter(x => ans[x.id] === k);
  const mine = ans[meId()] ?? null;
  const openEditor = () => go("crew", { crewId: c.id, eventId: ev.id, view: "meet" });
  if (!m) {
    return (
      <View className="gap-3">
        <Text className="text-ink-soft">{isSender(ev) ? "בחרו מקום ושעה, ואז כולם יאשרו." : `${nameOf(c, ev.senderId || "")} בוחר מקום ושעה…`}</Text>
        {live && isSender(ev) ? <Button trackFrom="StageCards" label="בחירת מקום ושעה" trackAs="pick_place_time" onPress={openEditor}><Icon name="pin" size={16} color={pal["accent-ink"]} /></Button> : null}
      </View>
    );
  }
  const ctr = m.lat != null && m.lng != null ? { lat: m.lat, lng: m.lng } : meetCenter(ev);
  // a new version of the plan, not the same one reopened by stepping back
  const plans = stageMsgs(c, ev.id).filter(x => x.stage === "meet" && x.meet);
  const before = plans[plans.indexOf(msg) - 1];
  const changed = (msg.version || 0) > 1 && (!before || (before.version || 0) < (msg.version || 0));
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-1.5"><Icon name="clock" size={15} color={pal.ink} /><Text weight="700" className="flex-1">{meetLine({ ...ev, meet: m })}</Text></View>
      {changed ? <Text size={12.5} weight="700" className="text-primary">המקום או הזמן שונו, צריך לאשר שוב.</Text> : null}
      <View className="h-[150px] overflow-hidden rounded-2xl border border-border">
        <ActivityMap pins={[{ key: "meet", lat: ctr.lat, lng: ctr.lng, color: pal.accent }]} fitPoints={[[ctr.lat, ctr.lng]]} fitKey={`m-${msg.at}`} maxZoom={16} interactive={false} accessibilityLabel="נקודת המפגש" />
      </View>
      <AnswerRows options={MEET_OPTS} mine={mine} who={by} total={coming.length} onPick={live && coming.some(x => x.id === meId()) ? k => answerMeet(ev, k) : undefined} />
      {live && isSender(ev) ? <Button trackFrom="StageCards" variant="outline" label="שינוי מקום או שעה" trackAs="change_place_time" onPress={openEditor}><Icon name="pencil" size={15} color={pal.ink} /></Button> : null}
      {live && isSender(ev) && (ev.meetVersion || 0) > 0 ? <Button trackFrom="StageCards" variant="outline" label="מעבר להיפגשות" trackAs="go_to_go" onPress={() => startGo(c, ev)}><Icon name="pin" size={15} color={pal.ink} /></Button> : null}
    </View>
  );
}

function GoBody({ c, ev, live, snap }: { c: Crew; ev: CrewEvent; live: boolean; snap?: string[] }) {
  const pal = usePal();
  const who = snap ? c.members.filter(m => snap.includes(m.id)) : attendees(c, ev);
  const ctr = meetCenter(ev);
  const locs = ev.locs || {};
  const sharing = !!locs[meId()];
  // while the page is open and sharing is on, my position is refreshed every few seconds
  useEffect(() => {
    if (!live || !sharing) return;
    const t = setInterval(() => { if (S.userLoc) shareLoc(ev, S.userLoc); }, 8000);
    return () => clearInterval(t);
  }, [live, sharing]);
  const toggle = async () => {
    if (sharing) { shareLoc(ev, null); return; }
    if (!S.userLoc) await requestLocation();
    if (S.userLoc) shareLoc(ev, S.userLoc);
  };
  const pins = [{ key: "meet", lat: ctr.lat, lng: ctr.lng, color: pal.accent },
    ...who.filter(m => locs[m.id]).map(m => ({ key: m.id, lat: locs[m.id].lat, lng: locs[m.id].lng, color: pal["ink-soft"] }))];
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-1.5"><Icon name="pin" size={15} color={pal.ink} /><Text weight="700" className="flex-1">{meetLine(ev)}</Text></View>
      {live ? (
        <>
          <View className="h-[220px] overflow-hidden rounded-2xl border border-border">
            <ActivityMap pins={pins} fitPoints={pins.map(p => [p.lat, p.lng] as [number, number])} fitKey={`go-${ev.id}-${pins.length}`} maxZoom={16} interactive accessibilityLabel="מפה: נקודת המפגש ומי שמשתף מיקום" />
          </View>
          <Text size={12.5} className="text-ink-soft">{Object.keys(locs).filter(id => who.some(m => m.id === id)).length} מתוך {who.length} משתפים מיקום. המיקום נראה רק למי שאישר הגעה, ורק כשמשתפים.</Text>
          <View className="flex-row flex-wrap gap-2">
            <Button trackFrom="StageCards" size="sm" variant={sharing ? "default" : "outline"} label={sharing ? "המיקום שלי משותף" : "שיתוף המיקום שלי"} trackAs="share_location" onPress={toggle}><Icon name="locate" size={15} color={sharing ? pal["accent-ink"] : pal.ink} /></Button>
            <Button trackFrom="StageCards" size="sm" variant="outline" label="Google Maps" trackAs="google_maps" onPress={() => openUrl(googleDirectionsUrl(ctr.lat, ctr.lng))}><Icon name="map" size={15} color={pal.ink} /></Button>
            <Button trackFrom="StageCards" size="sm" variant="outline" label="Moovit" trackAs="moovit" onPress={() => openUrl(moovitUrl(ctr.lat, ctr.lng, ev.meet.place || eventTitle(ev)))}><Icon name="send" size={15} color={pal.ink} /></Button>
          </View>
          {isSender(ev) ? <Button trackFrom="StageCards" variant="outline" label="סיום האירוע" trackAs="end_event" onPress={() => startRate(c, ev)}><Icon name="check" size={16} color={pal.ink} /></Button> : null}
        </>
      ) : null}
      <View className="flex-row items-center gap-2"><Faces ms={who} /><Text size={12.5} className="text-ink-soft">{who.length} אישרו הגעה</Text></View>
    </View>
  );
}

function RateBody({ c, ev, live, snap }: { c: Crew; ev: CrewEvent; live: boolean; snap?: StageMsg["snap"] }) {
  const pal = usePal();
  const reviews = snap?.reviews || ev.reviews || {};
  const came = attendees(c, ev);
  const canRate = live && came.some(m => m.id === meId());
  const done = !!reviews[meId()];
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  return (
    <View className="gap-3">
      {canRate && !done ? (
        <View className="gap-2.5">
          <Text className="text-ink-soft">מי שהגיע יכול לדרג. הדירוג והתגובה יופיעו בדף הפעילות, לא בחבורה.</Text>
          <View accessibilityRole="radiogroup" className="flex-row gap-1.5">
            {[1, 2, 3, 4, 5].map(n => (
              <Pressable trackFrom="StageCards" key={n} accessibilityRole="radio" accessibilityLabel={`${n}`} accessibilityState={{ checked: stars === n }} trackAs={"rate_" + n} noTrack onPress={() => setStars(n)} hitSlop={4}>
                <Icon name="star" size={34} color={n <= stars ? pal.gold || pal.accent : pal["ink-faint"]} strokeWidth={2} />
              </Pressable>))}
          </View>
          <Input value={text} onChangeText={setText} maxLength={100} placeholder="תגובה (לא חובה)" />
          <Button trackFrom="StageCards" disabled={!stars} label="פרסום הדירוג" trackAs="publish_rating" onPress={() => submitReview(ev, stars, text)}><Icon name="check" size={16} color={pal["accent-ink"]} /></Button>
        </View>
      ) : canRate ? <Text className="text-ink-soft">תודה, הדירוג שלך נוסף לדף הפעילות.</Text> : <Text className="text-ink-soft">{live ? "רק מי שאישר הגעה יכול לדרג." : "הדירוג נסגר."}</Text>}
      {Object.entries(reviews).map(([id, r]) => (
        <View key={id} className="gap-0.5 rounded-xl bg-secondary px-3 py-2">
          <View className="flex-row items-center gap-1.5"><Text weight="700" size={13}>{nameOf(c, id)}</Text><Text size={13} className="text-ink-soft">{"★".repeat(r.stars)}</Text></View>
          {r.text ? <Text size={13}>{r.text}</Text> : null}
        </View>))}
    </View>
  );
}

/** Going back to the vote or to meeting up: the stage as the sender will reopen it, and a button that does it. Nothing changes until it's pressed. */
export function StageBackEditor({ c, ev, stage }: { c: Crew; ev: CrewEvent; stage: Stage }) {
  const pal = usePal();
  const [vote, setVote] = useState<Rsvp>(ev.rsvp[meId()] ?? null);
  const done = () => {
    goBackTo(c, ev, stage);
    if (stage === "poll" && vote && vote !== ev.rsvp[meId()]) answer(ev, vote);
    go("crew", { crewId: c.id }, { replace: true });
  };
  return (
    <View className="gap-3 rounded-2xl border bg-card p-3.5" style={{ borderColor: pal.accent }}>
      <View className="flex-row items-center gap-2.5">
        <View className="size-[34px] items-center justify-center rounded-full" style={{ backgroundColor: pal.accent }}><Icon name={STAGE_ICON[stage]} size={17} color={pal["accent-ink"]} /></View>
        <Text display weight="800" size={16} className="flex-1">חזרה לשלב: {STAGE_NAME[stage]}</Text>
      </View>
      {stage === "poll" ? <>
        <Text size={13} className="text-ink-soft">ההצבעה תיפתח שוב לכולם, והתשובות שכבר ניתנו נשמרות. אפשר לשנות כאן את התשובה שלך.</Text>
        <AnswerRows options={POLL_OPTS} mine={vote} who={k => c.members.filter(m => (m.id === meId() ? vote : ev.rsvp[m.id] ?? null) === k)} total={c.members.filter(m => (m.id === meId() ? vote : ev.rsvp[m.id]) != null).length} onPick={k => setVote(k)} />
      </> : <>
        <Text size={13} className="text-ink-soft">השלב ייפתח שוב לכולם, עם המקום והשעה שנקבעו.</Text>
        <View className="flex-row items-center gap-1.5"><Icon name="pin" size={15} color={pal.ink} /><Text weight="700" className="flex-1">{meetLine(ev)}</Text></View>
        <View className="flex-row items-center gap-2"><Faces ms={attendees(c, ev)} /><Text size={12.5} className="text-ink-soft">{attendees(c, ev).length} אישרו הגעה</Text></View>
      </>}
      <Button trackFrom="StageCards" label={stage === "poll" ? "סיום וחזרה להצבעה" : "חזרה לשלב ההיפגשות"} trackAs="stage_back_done" onPress={done}><Icon name="check" size={16} color={pal["accent-ink"]} /></Button>
      <Button trackFrom="StageCards" variant="outline" label="ביטול" trackAs="stage_back_cancel" onPress={() => navBack()} />
    </View>
  );
}

/**
 * One stage message in the crew chat. The newest of an event is open (`live`); older ones shrink and fade, and a tap opens what had been collected.
 */
export function StageCard({ c, ev, msg }: { c: Crew; ev: CrewEvent; msg: StageMsg }) {
  const pal = usePal();
  const live = latestStageMsg(c, ev) === msg;
  const [open, setOpen] = useState(false);
  const time = new Date(msg.at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  const title = msg.stage === "meet" && (msg.version || 0) > 1 ? "עדכון: מקום או שעה" : STAGE_NAME[msg.stage];
  const summary = msg.stage === "poll" ? eventTitle(ev) : msg.stage === "meet" ? (msg.meet ? meetLine({ ...ev, meet: msg.meet }) : "בחירת מקום ושעה") : msg.stage === "go" ? meetLine(ev) : eventTitle(ev);
  const showBody = live || open;
  const newestOfStage = stageMsgs(c, ev.id).filter(m => m.stage === msg.stage).slice(-1)[0] === msg;
  const canBack = !live && newestOfStage && canGoBackTo(ev, msg.stage);
  return (
    <View className="w-full rounded-2xl border bg-card" style={{ borderColor: live ? pal.accent : pal.line, opacity: live ? 1 : 0.62, padding: live ? 14 : 10 }}>
      <View className="flex-row items-center gap-2.5">
      <Pressable trackFrom="StageCards" accessibilityRole="button" accessibilityState={{ expanded: showBody }} disabled={live} trackAs="event_toggle" noTrack onPress={() => setOpen(o => !o)} className="min-w-0 flex-1 flex-row items-center gap-2.5">
        <View className="items-center justify-center rounded-full" style={{ width: live ? 34 : 26, height: live ? 34 : 26, backgroundColor: live ? pal.accent : pal["chip-bg"] }}>
          <Icon name={STAGE_ICON[msg.stage]} size={live ? 17 : 13} color={live ? pal["accent-ink"] : pal["ink-soft"]} />
        </View>
        <View className="min-w-0 flex-1">
          <Text display weight="800" size={live ? 16 : 13.5} numberOfLines={1}>{title}</Text>
          {!live ? <Text size={12} numberOfLines={1} className="text-ink-soft">{summary}</Text> : null}
        </View>
        {!live ? <Icon name={open ? "chevronDown" : isRtl() ? "chevronBack" : "chevron"} size={14} color={pal["ink-faint"]} /> : null}
        <Text size={11} className="text-ink-faint">{time}</Text>
      </Pressable>
      {canBack ? (
        <Pressable trackFrom="StageCards" accessibilityRole="button" accessibilityLabel={`חזרה לשלב ${STAGE_NAME[msg.stage]}`} trackAs="stage_back_card" onPress={() => openStageBack(c, ev, msg.stage)} hitSlop={6}
          className="flex-row items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 active:opacity-70">
          <Icon name="repeat" size={12} color={pal.ink} /><Text size={12} weight="700">חזרה</Text>
        </Pressable>) : null}
      {live ? <Pressable trackFrom="StageCards" accessibilityRole="button" accessibilityLabel="דף הפעילות" trackAs="event_page" onPress={() => go("crew", { crewId: c.id, eventId: ev.id })} hitSlop={8}><Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal["ink-faint"]} /></Pressable> : null}
      </View>
      {showBody ? (
        <View className="mt-3">
          {msg.stage === "poll" ? <PollBody c={c} ev={ev} live={live} snap={msg.snap?.rsvp} />
            : msg.stage === "meet" ? <MeetBody c={c} ev={ev} msg={msg} live={live} snap={msg.snap?.meetRsvp} />
            : msg.stage === "go" ? <GoBody c={c} ev={ev} live={live} snap={msg.snap?.attendees} />
            : <RateBody c={c} ev={ev} live={live} snap={msg.snap} />}
        </View>) : null}
    </View>
  );
}
