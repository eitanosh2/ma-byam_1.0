import { useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, ScrollView, View, useWindowDimensions } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import {
  S, useApp, L as getT, isRtl, back, openDetail, passesPF, pfActive, pfOrigin, pfPlaceList,
  pfToggle, pfSetRadius, pfClear, notify, requestLocation, distanceText, MAP_RADII, logUserEvent, ensureLocation, allowLocation, logAction
} from "@/lib/app";
import { localISODate } from "@/lib/format";
import { CATEGORY_COLOR, hasCoords, haversineKm } from "@/lib/format";
import { useColors, openUrl, googleDirectionsUrl } from "@/lib/detail";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { EmptyState, Scene } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Chip } from "@/components/ui/chip";
import { Button } from "@/components/ui/button";
import ActivityMap from "@/components/map/ActivityMap";
import type { MapPin } from "@/components/map/types";
import { cn } from "@/lib/utils";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SHADOW } from "@/lib/ui";

const KIND_KEYS: Record<string, string> = Object.fromEntries(["club", "course", "workshop", "lecture", "event", "show", "camp", "tour", "competition", "other", "job", "volunteer"].map(k => [k, k]));

function MapNote({ text, btn }: { text: string; btn?: React.ReactNode }) {
  const pal = useColors();
  return (
    <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2.5">
      <Icon name="pin" size={22} color={pal.accent} /><Text size={13} className="flex-1 text-ink-soft">{text}</Text>{btn}
    </View>
  );
}

/** Distance section: origin (me / picked address), radius chips, or the "location needed" note. */
export function PfDistSection() {
  useApp();
  const t = getT();
  const pf = S.pf;
  return (
    <View className="gap-2.5">
      {S.userLoc && pf.anchor && (
        <View className="flex-row flex-wrap gap-2">
          <Chip on={pf.originMode === "me"} label={t.mapFromMe} trackAs="origin_me" onPress={() => { pf.originMode = "me"; notify(); }} />
          <Chip on={pf.originMode === "anchor"} label={pf.anchor.label} trackAs="origin_address" onPress={() => { pf.originMode = "anchor"; notify(); }} />
        </View>
      )}
      {pfOrigin() ? (
        <View className="flex-row flex-wrap gap-2">
          <Chip on={pf.radius === null} label={t.chipAll} trackAs="radius_all" onPress={() => pfSetRadius(null)} />
          {MAP_RADII.map(r => <Chip key={r} on={pf.radius === r} label={t.mapKm(r)} trackAs="radius" onPress={() => pfSetRadius(r)} />)}
        </View>
      ) : S.locStatus === "denied" ? <MapNote text={t.locDenied} btn={<Button trackFrom="MapScreen" size="sm" label={t.permAllow} trackAs="allow_location" onPress={allowLocation} />} />
        : S.locStatus === "off" ? <MapNote text={t.locOffMap} btn={<Button trackFrom="MapScreen" size="sm" label={t.permAllow} trackAs="allow_location" onPress={allowLocation} />} />
        : S.locStatus === "asking" ? <MapNote text={t.locAsking} />
        : S.locStatus === "unavailable" ? <MapNote text={t.locUnavailable} btn={<Button trackFrom="MapScreen" size="sm" label={t.locRetry} trackAs="retry_location" onPress={requestLocation} />} />
        : <MapNote text={t.locNeededForRadius} btn={<Button trackFrom="MapScreen" size="sm" label={t.locAllow} trackAs="allow_location" onPress={requestLocation} />} />}
      {pf.anchor ? <Button trackFrom="MapScreen" variant="ghost" size="sm" label={t.mapClearAddress} trackAs="clear_address" onPress={() => { pf.anchor = null; pf.originMode = "me"; notify(); }} /> : null}
    </View>
  );
}

type Result = { lat: number; lng: number; label: string };

export default function MapScreen() {
  useApp();
  useEffect(() => { ensureLocation(); logAction("map", localISODate(new Date())); }, []);
  const t = getT();
  const pal = useColors();
  const rtl = isRtl();
  const pf = S.pf;
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [panel, setPanel] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [fly, setFly] = useState<{ lat: number; lng: number; zoom: number; nonce: number } | null>(null);
  const seq = useRef(0);

  const list = S.activities.filter(a => hasCoords(a) && passesPF(a));
  const groups = useMemo(() => {
    const g = new Map<string, any[]>();
    for (const a of list) {
      const k = a.lat.toFixed(4) + "," + a.lng.toFixed(4);
      if (!g.has(k)) g.set(k, []);
      g.get(k)!.push(a);
    }
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.map(a => a.id).join(",")]);

  const pins: MapPin[] = [...groups.entries()].map(([key, items]) => {
    const same = items.every(x => x.category === items[0].category);
    return { key, lat: items[0].lat, lng: items[0].lng, count: items.length, color: same ? (CATEGORY_COLOR[items[0].category] || "#0A8FBF") : "#14120B" };
  });

  const origin = pfOrigin();
  const circle = origin && pf.radius != null ? { lat: origin.lat, lng: origin.lng, radiusKm: pf.radius } : null;
  // Re-frame when what is shown or where the user / anchor is changes; a language change alone does not move the map.
  const fitKey = JSON.stringify([list.map(a => a.id), pf, S.userLoc]);
  let fitPoints: [number, number][] = pins.map(p => [p.lat, p.lng]);
  let maxZoom = 15;
  if (circle) { /* fitCircle */ }
  else if (pf.anchor && pf.originMode === "anchor") { fitPoints = [[pf.anchor.lat, pf.anchor.lng]]; }
  else if (fitPoints.length) {
    // The user is included only when near the catalog; someone far away would get a world-sized view.
    if (S.userLoc && fitPoints.some(p => haversineKm(S.userLoc!.lat, S.userLoc!.lng, p[0], p[1]) < 60)) fitPoints = [...fitPoints, [S.userLoc.lat, S.userLoc.lng]];
  } else if (S.userLoc) { fitPoints = [[S.userLoc.lat, S.userLoc.lng]]; maxZoom = 13; }

  // Address search goes to OpenStreetMap's Nominatim, only on submit and only with the typed text.
  async function geocode(text: string) {
    if (!text) return;
    const my = ++seq.current;
    setLoading(true); setErr(""); setResults([]);
    try {
      const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=il&accept-language=" + S.lang
        + "&viewbox=35.10,31.88,35.32,31.70&q=" + encodeURIComponent(text);
      const res = await fetch(url);
      if (!res.ok) throw new Error("http " + res.status);
      const data = await res.json();
      if (my !== seq.current) return;
      let rs: Result[] = data.map((x: any) => ({ lat: Number(x.lat), lng: Number(x.lon), label: String(x.display_name).split(",").slice(0, 2).join(",").trim() }));
      rs = rs.filter((r, i, all) => all.findIndex(x => x.label === r.label) === i);
      setResults(rs);
      if (!rs.length) setErr(getT().mapNoResults);
    } catch {
      if (my !== seq.current) return;
      setErr(getT().mapSearchFail);
    }
    setLoading(false);
  }

  const chips: [string, string, number][] = [
    ["cat", t.filterInterest, pf.cats.length],
    ["kind", t.filterKind, pf.kinds.length],
    ["place", t.filterPlace, pf.places.length],
    ["dist", pf.radius != null ? t.mapKm(pf.radius) : t.mapDistChip, pf.radius != null ? 1 : 0],
  ];

  function panelBody() {
    if (!panel) return null;
    if (panel === "search") {
      const qq = q.trim();
      const locals = qq ? pfPlaceList().filter(n => n.includes(qq)).slice(0, 4) : [];
      return (
        <View className="gap-2.5">
          {locals.length > 0 && <>
            <Text display weight="700" size={12} className="text-ink-faint">{t.mapPlacesFound}</Text>
            <View className="flex-row flex-wrap gap-2">
              {locals.map(name => <Chip key={name} on={false} label={name} trackAs="place_suggestion" onPress={() => { pf.places = [name]; setPanel(null); setQ(""); logUserEvent("filter"); notify(); }} />)}
            </View></>}
          {loading ? <MapNote text={t.mapSearching} /> : null}
          {results.length > 0 && <>
            <Text display weight="700" size={12} className="text-ink-faint">{t.mapAddressesFound}</Text>
            {results.map((r, i) => (
              <Pressable trackFrom="MapScreen" key={i} accessibilityRole="button" className="flex-row items-center gap-2.5 rounded-xl px-2 py-2.5 active:bg-secondary"
                trackAs="address_result" onPress={() => {
                  pf.anchor = { lat: r.lat, lng: r.lng, label: r.label };
                  pf.originMode = "anchor";
                  if (pf.radius == null) pf.radius = 3; // an address with no distance would filter nothing
                  setPanel("dist"); setQ(r.label); setResults([]); Keyboard.dismiss(); notify();
                }}>
                <Icon name="pin" size={16} color={pal.accent} /><Text className="flex-1">{r.label}</Text>
              </Pressable>))}
          </>}
          {err ? <MapNote text={err} /> : null}
          {!qq ? <Text display weight="700" size={12} className="text-ink-faint">{t.mapSearchHint}</Text>
            : !loading && !results.length && !err ? <Button trackFrom="MapScreen" size="sm" label={t.mapSearchAddress} trackAs="search_address" onPress={() => geocode(qq)} /> : null}
        </View>
      );
    }
    return (
      <View className="gap-2.5">
        {panel === "dist" ? <PfDistSection /> : (
          <View className="flex-row flex-wrap gap-2">
            {panel === "cat" && Object.keys(t.categories).map(c => (
              <Chip key={c} cat={c} on={pf.cats.includes(c)} label={t.categories[c]} trackAs="filter_category" onPress={() => pfToggle("cats", c)} />))}
            {panel === "kind" && Object.keys(KIND_KEYS).map(k => (
              <Chip key={k} on={pf.kinds.includes(k)} label={(t as any).kindTypes[k]} trackAs="filter_type" onPress={() => pfToggle("kinds", k)} />))}
            {panel === "place" && pfPlaceList().map(p => (
              <Chip key={p} on={pf.places.includes(p)} label={p} trackAs="filter_place" onPress={() => pfToggle("places", p)} />))}
          </View>
        )}
        {pfActive() > 0 ? <Button trackFrom="MapScreen" variant="ghost" size="sm" label={t.filterClear} trackAs="clear_filters" onPress={pfClear} /> : null}
      </View>
    );
  }

  const selItems = sel ? groups.get(sel) : null;
  // fills the screen down to the bottom bar: header, paddings and the bar take about 150px plus the safe areas
  const mapH = Math.max(340, height - 150 - insets.top - insets.bottom);

  // The map cannot render (device without map support): the same venues as a list, each with a directions link.
  const fallback = (
    <ScrollView className="flex-1 bg-secondary" contentContainerClassName="gap-2 p-3.5">
      <Text size={13} className="text-ink-soft">{t.mapLoadFail}</Text>
      {[...groups.values()].map((items, i) => (
        <View key={i} className="gap-1 rounded-2xl border border-border bg-card p-3">
          <View className="flex-row items-center justify-between gap-2">
            <Text weight="700" className="flex-1">{items[0].location_name || items[0].neighborhood || ""}</Text>
            <Button trackFrom="MapScreen" size="sm" label={t.mapNavigate} trackAs="navigate" onPress={() => openUrl(googleDirectionsUrl(items[0].lat, items[0].lng))} />
          </View>
          {items.map(a => <Pressable trackFrom="MapScreen" key={a.id} trackAs="pin_activity" onPress={() => openDetail(a.id)}><Text size={13.5} className="text-ink-soft">{a.title}</Text></Pressable>)}
        </View>))}
    </ScrollView>
  );

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <Pressable trackFrom="MapScreen" accessibilityRole="button" accessibilityLabel={t.backLabel} trackAs="back" onPress={() => back("home")}
          className="size-10 items-center justify-center rounded-full border border-border bg-card">
          <Icon name={rtl ? "chevronBack" : "chevron"} color={pal.ink} />
        </Pressable>
        <Text display weight="800" size={22}>{t.mapTitle}</Text>
      </View>
      <View className="overflow-hidden rounded-2xl border border-border bg-secondary" style={{ height: mapH }}>
        <ActivityMap pins={pins} userLoc={S.userLoc} anchor={pf.anchor} circle={circle} interactive
          fitPoints={fitPoints} fitCircle={!!circle} maxZoom={maxZoom} fitKey={fitKey} flyTo={fly} fallback={fallback}
          onPinPress={k => { setSel(k); setPanel(null); }} onMapPress={() => { setSel(null); if (panel) { setPanel(null); Keyboard.dismiss(); } }} />

        <View pointerEvents="box-none" style={{ position: "absolute", top: 10, start: 10, end: 10 }} className="gap-2">
          <View className="flex-row items-center gap-2 rounded-full border border-border bg-card ps-3.5 pe-1.5" style={{ elevation: 4 }}>
            <Input value={q} placeholder={t.mapSearchPlaceholder} accessibilityLabel="Search" returnKeyType="search"
              onFocus={() => setPanel(p => (p === "search" ? p : "search"))}
              onChangeText={v => { setQ(v); setResults([]); setErr(""); seq.current++; setLoading(false); setPanel("search"); }}
              onSubmitEditing={() => { setPanel("search"); geocode(q.trim()); }}
              className="min-h-11 flex-1 border-0 bg-transparent px-0" />
            <Pressable trackFrom="MapScreen" accessibilityRole="button" accessibilityLabel="Search" trackAs="search" onPress={() => { setPanel("search"); geocode(q.trim()); Keyboard.dismiss(); }}
              className="size-9 items-center justify-center rounded-full bg-primary"><Icon name="search" size={16} color={pal["accent-ink"]} /></Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pb-0.5">
            {chips.map(([k, label, n]) => (
              <Pressable trackFrom="MapScreen" key={k} accessibilityRole="button" accessibilityState={{ expanded: panel === k }} trackAs={"panel_" + k} noTrack onPress={() => setPanel(panel === k ? null : k)}
                className={cn("flex-row items-center gap-1 rounded-full border py-2 ps-3.5 pe-2.5", n ? "border-primary bg-primary" : "border-input bg-card")} style={{ elevation: 3 }}>
                <Text display weight="700" size={13} className={n ? "text-primary-foreground" : "text-ink"}>{label}{k !== "dist" && n ? ` · ${n}` : ""}</Text>
                <View style={{ transform: [{ rotate: panel === k ? "180deg" : "0deg" }] }}><Icon name="chevronDown" size={16} color={n ? pal["accent-ink"] : pal.ink} strokeWidth={2.1} /></View>
              </Pressable>))}
          </ScrollView>
          {panel ? (
            <ScrollView className="rounded-2xl bg-card" style={[SHADOW.float, { maxHeight: height * 0.4 }]} contentContainerClassName="p-3.5" keyboardShouldPersistTaps="handled">
              {panelBody()}
            </ScrollView>) : null}
        </View>

        {list.length === 0 && !panel ? (
          <View style={{ position: "absolute", top: 110, start: 14, end: 14 }} className="items-center gap-1 rounded-2xl bg-card px-3.5 py-3"><Scene name="map" height={64} /><Text size={13} className="text-center text-ink-soft">{t.mapEmpty}</Text></View>) : null}

        <Pressable trackFrom="MapScreen" accessibilityRole="button" accessibilityLabel={t.locMe}
          trackAs="my_location" onPress={() => { if (S.userLoc) setFly({ lat: S.userLoc.lat, lng: S.userLoc.lng, zoom: 14, nonce: Date.now() }); allowLocation(); }}
          style={{ position: "absolute", bottom: selItems ? 190 : 24, end: 12, elevation: 4 }} className="size-11 items-center justify-center rounded-full border border-border bg-card">
          <Icon name="locate" size={22} color={pal.accent} />
        </Pressable>

        {selItems ? (
          <View style={[SHADOW.float, { position: "absolute", bottom: 10, start: 10, end: 10 }]} className="gap-1 rounded-2xl bg-card p-3">
            <View className="flex-row items-center gap-1.5">
              <Icon name="pin" size={15} color={pal["ink-faint"]} />
              <Text display weight="700" size={12} className="flex-1 text-ink-faint">{selItems[0].location_name || selItems[0].neighborhood || ""}</Text>
              <Pressable trackFrom="MapScreen" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="pin_close" onPress={() => setSel(null)} hitSlop={8}><Icon name="x" size={16} color={pal["ink-faint"]} /></Pressable>
            </View>
            {selItems.slice(0, 6).map(a => (
              <Pressable trackFrom="MapScreen" key={a.id} accessibilityRole="button" trackAs="pin_activity" onPress={() => openDetail(a.id)} className="flex-row items-center gap-2.5 rounded-xl px-1.5 py-2 active:bg-secondary">
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: CATEGORY_COLOR[a.category] || "#0A8FBF" }} />
                <View className="min-w-0 flex-1">
                  <Text display weight="700" size={13.5} numberOfLines={1}>{a.title}</Text>
                  <Text size={11.5} className="text-ink-faint">{[t.categories[a.category] || a.category, distanceText(a)].filter(Boolean).join(" · ")}</Text>
                </View>
              </Pressable>))}
            {selItems.length > 6 ? <Text size={12} className="px-1.5 text-ink-faint">{t.mapMore(selItems.length - 6)}</Text> : null}
          </View>) : null}
      </View>
    </View>
  );
}
