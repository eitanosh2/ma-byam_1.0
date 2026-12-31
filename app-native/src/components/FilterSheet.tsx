import { useState } from "react";
import { Modal, ScrollView, TextInput, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import Animated, { FadeIn, LinearTransition, useSharedValue, useAnimatedStyle, withSequence, withTiming, withSpring } from "react-native-reanimated";
import { textScale } from "@/lib/scale";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useT, notify, go, logUserEvent, matchesQuery, pfActivities, pfPlaceList, pfToggle, pfToggleDay, pfSetPrice, pfSetRadius, pfClear, pfOrigin, MAP_RADII,
  requestLocation, dismissLocPrompt, showLocPrompt } from "@/lib/app";
import { LANG_DIR } from "@/lib/strings";
import { CATEGORY_COLOR, placeOf } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { SvgXml } from "react-native-svg";
import { Text, bodyFamily } from "@/components/ui/text";
import { Chip } from "@/components/home/Chip";
import { KIND_EMOJI } from "@/components/ui/emoji";
import { tint, listInk } from "@/lib/colors";
import { useEffect } from "react";
import { KIND_KEYS } from "@/components/home/PfBar";
import { useCol } from "@/lib/home";
import { presentCategories, presentKinds } from "@/lib/present";
import { SHADOW } from "@/lib/ui";

function SmallBtn({ trackAs, label, onPress, quiet, className }: { trackAs?: string; label: string; onPress: () => void; quiet?: boolean; className?: string }) {
  return (
    <Pressable trackFrom="FilterSheet" accessibilityRole="button" trackAs={trackAs} onPress={onPress} className={(quiet ? "px-2.5 py-1.5 " : "rounded-md bg-primary px-4 py-[9px] ") + "items-center justify-center " + (className || "")}>
      <Text display weight="700" size={13} className={quiet ? "text-ink underline" : "text-primary-foreground"}>{label}</Text>
    </Pressable>
  );
}

/** Why there is no distance filter yet (or what is wrong with the fix). Reused by the map. */
export function LocNote() {
  const t = useT(); const pal = useCol();
  const st = S.locStatus;
  const text = st === "denied" ? t.locDenied : st === "asking" ? t.locAsking : st === "unavailable" ? t.locUnavailable : t.locNeededForRadius;
  const label = st === "unavailable" ? t.locRetry : st === "idle" || st === "granted" ? t.locAllow : null;
  return (
    <View className="flex-row items-center gap-2.5 rounded-xl bg-secondary px-3 py-2.5">
      <Icon name="pin" size={22} color={pal.accent} /><Text size={13} className="flex-1 text-ink-soft">{text}</Text>
      {label && <SmallBtn label={label} trackAs="allow_location" onPress={requestLocation} />}
    </View>
  );
}

function DistSection() {
  const t = useT();
  const pf = S.pf;
  return (
    <View className="gap-2.5">
      {S.userLoc && pf.anchor && (
        <View className="flex-row flex-wrap gap-2">
          <Chip on={pf.originMode === "me"} label={t.mapFromMe} trackAs="origin_me" onClick={() => { pf.originMode = "me"; notify(); }} />
          <Chip on={pf.originMode === "anchor"} label={pf.anchor.label} trackAs="origin_address" onClick={() => { pf.originMode = "anchor"; notify(); }} />
        </View>
      )}
      {pfOrigin()
        ? <View className="flex-row flex-wrap gap-2">
            <Chip on={pf.radius === null} label={t.chipAll} trackAs="radius_all" onClick={() => pfSetRadius(null)} />
            {MAP_RADII.map(r => <Chip key={r} on={pf.radius === r} label={t.mapKm(r)} trackAs="radius" onClick={() => pfSetRadius(r)} />)}
          </View>
        : <LocNote />}
      {pf.anchor && <SmallBtn quiet label={t.mapClearAddress} className="self-start" trackAs="clear_address" onPress={() => { pf.anchor = null; pf.originMode = "me"; notify(); }} />}
    </View>
  );
}

const STEPS = ["what", "where", "when", "price"] as const;
type Step = typeof STEPS[number];
let sxQuery = ""; // the keyword typed in the search; kept while the app is open

/** A closed step: one white pill with the question at the start and the current answer at the end (Airbnb's "איפה | בקרבת מקום"). */
function ClosedStep({ trackAs, label, value, active, onPress }: { trackAs?: string; label: string; value: string; active: boolean; onPress: () => void }) {
  const pal = useCol();
  return (
    <Animated.View layout={LinearTransition.duration(220)} entering={FadeIn.duration(160)}>
      <Pressable trackFrom="FilterSheet" accessibilityRole="button" trackAs={trackAs} noTrack onPress={onPress} className="flex-row items-center justify-between gap-3 rounded-2xl bg-card px-5 py-[18px] active:opacity-80" style={SHADOW.card}>
        <Text weight="600" size={14} className="text-ink-soft">{label}</Text>
        <Text weight="700" size={14} numberOfLines={1} className={"min-w-0 flex-shrink " + (active ? "text-ink" : "text-ink-soft")}>{value}</Text>
      </Pressable>
    </Animated.View>
  );
}

/** The open step: a big card with the question as its heading. */
function OpenStep({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Animated.View layout={LinearTransition.duration(220)} entering={FadeIn.duration(220)} style={[SHADOW.card, { borderRadius: 24 }]}>
      <View className="gap-4 rounded-3xl bg-card px-5 pb-6 pt-5">
        <Text display weight="800" size={26} className="text-ink">{title}</Text>
        {children}
      </View>
    </Animated.View>
  );
}

/** A list row with a square icon tile, like Airbnb's suggested destinations. */
// Small line drawings for the places, in the manner of Airbnb's destination tiles (drawn here, 48x48).
const PLACE_ART = [
  // stone houses with arched windows
  '<path d="M6 40V24l9-7 9 7v16M24 40V20l9-7 9 7v20M3 40h42"/><path d="M12 40v-7a3 3 0 0 1 6 0v7M30 28a3 3 0 0 1 6 0v4h-6z"/>',
  // city: towers and a crane
  '<path d="M5 41V20h10v21M15 41V11h11v30M26 41V25h9v16M35 41V17h8v24M3 41h42"/><path d="M19 16h3M19 22h3M19 28h3M8 25h3M8 31h3M29 30h3M38 22h2M38 28h2"/>',
  // hills and cypresses
  '<path d="M3 40c7-10 14-12 21-6s12 4 21-4"/><path d="M14 33c0-8 2-15 3-18 1 3 3 10 3 18zM30 31c0-7 2-12 3-15 1 3 3 8 3 15z"/><path d="M17 33v5M33 31v6M3 41h42"/><circle cx="39" cy="11" r="4"/>',
  // the wall with a gate
  '<path d="M4 41V22h4v-3h4v3h4v-3h4v3h8v-3h4v3h4v-3h4v3h4v19"/><path d="M20 41v-8a4 4 0 0 1 8 0v8M3 41h42M4 30h40"/>',
  // a dome over a building
  '<path d="M8 41V28h32v13M13 28a11 11 0 0 1 22 0M24 17v-5M22 13h4M3 41h42"/><path d="M14 41v-6M20 41v-6M28 41v-6M34 41v-6"/>',
  // a tower and a tree
  '<path d="M10 41V15l5-5 5 5v26M10 15h10M14 20h2M14 27h2"/><path d="M33 41V31M27 28c0-6 3-10 6-10s6 4 6 10-3 5-6 5-6 1-6-5zM3 41h42"/>',
];
function placeArtIndex(name: string) { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % PLACE_ART.length; }
function PlaceTile({ art, ink, on }: { art: string; ink: string; on?: boolean }) {
  const pal = useCol();
  const stroke = on ? pal["accent-ink"] : ink;
  return <SvgXml width={40} height={40} xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`} />;
}

function OptionRow({ trackAs, icon, title, sub, on, onPress, ink, art, glyph }: { trackAs?: string; glyph?: string; icon: string; title: string; sub?: string; on?: boolean; onPress: () => void; ink?: string; art?: string }) {
  const pal = useCol();
  const c = ink || pal.accent;
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  // A small bounce when chosen
  useEffect(() => { if (on) pop.value = withSequence(withTiming(1.14, { duration: 130 }), withSpring(1, { damping: 7 })); }, [on]);
  return (
    <Pressable trackFrom="FilterSheet" accessibilityRole="button" accessibilityState={{ selected: !!on }} trackAs={trackAs} onPress={onPress} className="flex-row items-center gap-3.5 rounded-xl py-1.5 active:opacity-70">
      <Animated.View style={[{ width: 60, height: 60, alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: 16, backgroundColor: on ? c : tint(c, 0.2), borderWidth: 1, borderColor: tint(c, 0.35) }, popStyle]}>
        {glyph ? <Text display weight="800" size={17} style={{ color: on ? pal["accent-ink"] : c }}>{glyph}</Text> : art ? <PlaceTile art={art} ink={c} on={on} /> : <Icon name={icon} size={26} color={on ? pal["accent-ink"] : c} strokeWidth={2.1} />}
      </Animated.View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="700" size={15} className="text-ink">{title}</Text>
        {sub ? <Text size={12.5} className="text-ink-soft">{sub}</Text> : null}
      </View>
      {on && <Icon name="check" size={20} color={pal.accent} strokeWidth={2.6} />}
    </Pressable>
  );
}

/** Seven round day buttons in a row, Sunday first, like the top of a calendar. */
export function DayCircles() {
  const t = useT(); const pal = useCol();
  return (
    <View className="flex-row justify-between">
      {[0, 1, 2, 3, 4, 5, 6].map(d => {
        const on = S.pf.days.includes(d);
        return (
          <Pressable trackFrom="FilterSheet" key={d} accessibilityRole="button" accessibilityLabel={t.dayLong[d]} accessibilityState={{ selected: on }} trackAs={"day_" + d} onPress={() => pfToggleDay(d)}
            className="size-11 items-center justify-center rounded-full border" style={{ backgroundColor: on ? pal.accent : "transparent", borderColor: on ? pal.accent : pal.field }}>
            <Text weight="700" size={13} style={{ color: on ? pal["accent-ink"] : pal.ink }}>{t.dayShort[d]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The search, full screen like Airbnb's: what / where / when / how much, one open at a time.
 * "Next" (or picking a place) moves straight to the following step; the last step's button runs the search and opens the results.
 */
export default function FilterSheet() {
  const t = useT(); const pal = useCol(); const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>("what");
  const [q, setQ] = useState(sxQuery);
  const pf = S.pf;
  const close = () => { sxQuery = q; S.filterSheetOpen = false; notify(); };
  const idx = STEPS.indexOf(step);
  const last = idx === STEPS.length - 1;
  const next = () => setStep(s => STEPS[Math.min(STEPS.indexOf(s) + 1, STEPS.length - 1)]);
  const search = () => {
    sxQuery = q; S.filterSheetOpen = false; setStep("what");
    logUserEvent("search");
    // From a type page the search stays inside that type; from anywhere else it opens the results page.
    const onResults = S.screen === "archive";
    const mode = onResults && String(S.params.mode || "").startsWith("group:") ? S.params.mode : "search";
    go("archive", { mode, q: q.trim() }, { replace: onResults });
  };
  const clearAll = () => { setQ(""); sxQuery = ""; pfClear(); setStep("what"); };

  const n = pf.cats.length + pf.kinds.length;
  const whatValue = q.trim() ? `"${q.trim()}"` : n === 0 ? t.sxAny : n === 1 ? (pf.cats[0] ? t.categories[pf.cats[0]] : (t as any).kindTypes[pf.kinds[0]]) : t.sxSelected(n);
  const whereValue = pf.radius != null ? `${t.sxNearMe} · ${t.mapKm(pf.radius)}` : pf.places.length ? pf.places.join(", ") : t.sxAnywhere;
  const whenValue = pf.days.length ? [...pf.days].sort().map(d => t.dayShort[d]).join(" ") : t.sxAnyDay;
  const priceValue = pf.free ? t.priceFree : pf.priceMax != null ? t.priceUpTo(pf.priceMax) : t.priceAny;
  const PRICE_STEPS = [50, 100, 200, 400];

  const placeCounts = new Map<string, number>();
  S.activities.forEach(a => { const p = placeOf(a); if (p) placeCounts.set(p, (placeCounts.get(p) || 0) + 1); });
  const pickPlace = (p: string) => {
    const on = pf.places.length === 1 && pf.places[0] === p;
    pf.places = on ? [] : [p]; pf.radius = null; logUserEvent("filter"); notify();
    if (!on) setTimeout(next, 180); // a place is one choice: go straight on to "when"
  };
  const pickNear = () => {
    if (pf.radius != null) { pfSetRadius(null); return; }
    pf.places = []; pf.originMode = "me";
    if (S.locStatus !== "granted") requestLocation();
    pfSetRadius(5);
    setTimeout(next, 180);
  };
  const setDays = (d: number[]) => { pf.days = d; logUserEvent("filter"); notify(); };
  const same = (a: number[], b: number[]) => a.length === b.length && a.every(x => b.includes(x));

  const openBody: Record<Step, React.ReactNode> = {
    what: (
      <OpenStep title={t.sxWhat}>
        <View className="min-h-[54px] flex-row items-center gap-2.5 rounded-2xl border px-4" style={{ borderColor: pal.field }}>
          <Icon name="search" size={18} color={pal.ink} strokeWidth={2.3} />
          <TextInput value={q} onChangeText={setQ} placeholder={t.searchPlaceholder} placeholderTextColor={pal["ink-soft"]} returnKeyType="next"
            onSubmitEditing={next} accessibilityLabel={t.sxTextLabel}
            style={{ flex: 1, minWidth: 0, paddingVertical: 14, color: pal.ink, fontFamily: bodyFamily(S.lang, "700"), fontSize: 15 * textScale(), textAlign: "auto", outlineStyle: "none" } as any} />
        </View>
        <Text weight="700" size={13} className="text-ink-soft">{t.filterInterest}</Text>
        <View className="flex-row flex-wrap gap-2">{presentCategories(Object.keys(t.categories)).map(c =>
          <Chip grid key={c} cat={c} on={pf.cats.includes(c)} label={t.categories[c]} trackAs="category" onClick={() => pfToggle("cats", c)} />)}</View>
        <Text weight="700" size={13} className="text-ink-soft">{t.filterKind}</Text>
        <View className="flex-row flex-wrap gap-2">{presentKinds(Object.keys(KIND_KEYS)).map(k =>
          <Chip grid key={k} emoji={KIND_EMOJI[k]} on={pf.kinds.includes(k)} label={(t as any).kindTypes[k]} trackAs="type" onClick={() => pfToggle("kinds", k)} />)}</View>
      </OpenStep>
    ),
    where: (
      <OpenStep title={t.sxWhere}>
        <OptionRow ink={pal["cat-sport"]} icon="send" title={t.sxNearMe} sub={S.locStatus === "denied" ? t.locDenied : t.sxNearMeSub} on={pf.radius != null} trackAs="near_me" onPress={pickNear} />
        {pf.radius != null && pfOrigin() && (
          <View className="flex-row flex-wrap gap-2">{MAP_RADII.map(r => <Chip key={r} small on={pf.radius === r} label={t.mapKm(r)} trackAs="radius" onClick={() => pfSetRadius(r)} />)}</View>
        )}
        <Text weight="700" size={13} className="mt-1 text-ink-soft">{t.sxPlacesLabel}</Text>
        {pfPlaceList().map((p, i) => (
          <OptionRow key={p} ink={listInk(pal, i)} icon="pin" art={PLACE_ART[placeArtIndex(p)]} title={p} sub={t.sxPlaceCount(placeCounts.get(p) || 0)} on={pf.places.includes(p)} trackAs="place" onPress={() => pickPlace(p)} />
        ))}
      </OpenStep>
    ),
    when: (
      <OpenStep title={t.sxWhen}>
        <View className="flex-row gap-2">
          <Chip fill icon="calendar" on={!pf.days.length} label={t.sxAnyDay} trackAs="days_any" onClick={() => setDays([])} />
          <Chip fill icon="clock" on={same(pf.days, [0, 1, 2, 3, 4])} label={t.sxWeekdays} trackAs="days_weekdays" onClick={() => setDays([0, 1, 2, 3, 4])} />
          <Chip fill icon="sun" on={same(pf.days, [5, 6])} label={t.sxWeekend} trackAs="days_weekend" onClick={() => setDays([5, 6])} />
        </View>
        <Text weight="700" size={13} className="text-ink-soft">{t.sxPickDays}</Text>
        <DayCircles />
      </OpenStep>
    ),
    price: (
      <OpenStep title={t.sxPrice}>
        <OptionRow ink={pal["cat-tech"]} icon="ticket" title={t.priceAny} on={!pf.free && pf.priceMax == null} trackAs="price_any" onPress={() => pfSetPrice(false, null)} />
        <OptionRow ink={pal["cat-wellbeing"]} icon="heart" glyph="0₪" title={t.priceFree} on={pf.free} trackAs="price_free" onPress={() => pfSetPrice(true, null)} />
        <Text weight="700" size={13} className="mt-1 text-ink-soft">{t.sxMaxPrice}</Text>
        <View className="flex-row flex-wrap gap-2">
          {PRICE_STEPS.map(p => <Chip key={p} icon="coin" on={!pf.free && pf.priceMax === p} label={t.priceUpTo(p)} trackAs="price_up_to" onClick={() => pfSetPrice(false, p)} />)}
        </View>
        <Text size={12.5} className="text-ink-soft">{t.priceNote}</Text>
      </OpenStep>
    ),
  };
  const closed: Record<Step, [string, string, boolean]> = {
    what: [t.sxWhat.replace("?", "").replace("؟", ""), whatValue, !!q.trim() || n > 0],
    where: [t.sxWhere.replace("?", "").replace("؟", ""), whereValue, pf.places.length > 0 || pf.radius != null],
    when: [t.sxWhen.replace("?", "").replace("؟", ""), whenValue, pf.days.length > 0],
    price: [t.sxPrice.replace("?", "").replace("؟", ""), priceValue, pf.free || pf.priceMax != null],
  };
  const count = pfActivities().filter(a => matchesQuery(a, q.trim())).length;

  return (
    <Modal visible={S.filterSheetOpen} animationType="slide" presentationStyle="fullScreen" onRequestClose={close} statusBarTranslucent>
      {/* Modal content lives outside the root view, so the direction is set again here */}
      <View className="flex-1 bg-background" style={{ direction: LANG_DIR[S.lang], paddingTop: insets.top }}>
        <View className="mx-auto w-full flex-1">
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Pressable trackFrom="FilterSheet" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="close" onPress={close}
              className="size-10 items-center justify-center rounded-full border border-border bg-card" style={SHADOW.card}>
              <Icon name="x" size={18} color={pal.ink} strokeWidth={2.3} />
            </Pressable>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 14, paddingBottom: 24, paddingTop: 6 }} keyboardShouldPersistTaps="handled">
            {STEPS.map(s => s === step
              ? <View key={s}>{openBody[s]}</View>
              : <ClosedStep key={s} label={closed[s][0]} value={closed[s][1]} active={closed[s][2]} trackAs={"step_" + s} onPress={() => setStep(s)} />)}
          </ScrollView>
          <View className="flex-row items-center justify-between gap-4 border-t border-border bg-background px-5 pt-3" style={{ paddingBottom: 14 + insets.bottom }}>
            <Pressable trackFrom="FilterSheet" accessibilityRole="button" trackAs="clear_all" onPress={clearAll} className="px-1 py-2">
              <Text display weight="700" size={15} className="text-ink underline">{t.sxClearAll}</Text>
            </Pressable>
            {last ? (
              <Pressable trackFrom="FilterSheet" accessibilityRole="button" trackAs="search" onPress={search} className="flex-row items-center gap-2 rounded-xl bg-primary px-6 py-3.5 active:opacity-90">
                <Icon name="search" size={17} color={pal["accent-ink"]} strokeWidth={2.5} />
                <Text display weight="700" size={15} className="text-primary-foreground">{`${t.sxSearch} · ${count}`}</Text>
              </Pressable>
            ) : (
              <Pressable trackFrom="FilterSheet" accessibilityRole="button" trackAs="next" onPress={next} className="rounded-xl bg-primary px-8 py-3.5 active:opacity-90">
                <Text display weight="700" size={15} className="text-primary-foreground">{t.sxNext}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** The soft prompt of the app itself; the system permission dialog appears only after allow. */
export function LocPrompt() {
  const t = useT(); const pal = useCol();
  if (!showLocPrompt()) return null;
  const asking = S.locStatus === "asking";
  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5" style={SHADOW.card}>
      <View className="size-10 items-center justify-center rounded-full bg-accent"><Icon name="pin" size={20} color={pal.accent} /></View>
      <Text size={13.5} className="flex-1 text-ink-soft">{asking ? t.locAsking : t.locPromptText}</Text>
      {!asking && (
        <View className="items-stretch gap-1">
          <SmallBtn label={t.locAllow} trackAs="allow_location" onPress={requestLocation} />
          <SmallBtn quiet label={t.locLater} trackAs="location_later" onPress={dismissLocPrompt} />
        </View>
      )}
    </View>
  );
}
