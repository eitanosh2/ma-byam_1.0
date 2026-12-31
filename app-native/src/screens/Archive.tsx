import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, back, notify, logUserEvent, newestActivities, weekActivities, recommendedActivities, categoryOrder,
  matchesQuery, isRtl, pfActivities, pfActive, pfToggle, pfSetPrice, pfSetRadius, typeGroupOf, requestLocation, distanceKm } from "@/lib/app";
import { activityTimestamp, hasCoords } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { EmptyState, Scene } from "@/components/ui/empty-state";
import { Chip } from "@/components/home/Chip";
import { PfTags } from "@/components/home/PfBar";
import { DataNotice } from "@/components/home/DataNotice";
import { FavRow } from "@/components/activity/FavRow";
import { useCol } from "@/lib/home";
import { SHADOW } from "@/lib/ui";
import { jobShown } from "@/lib/app";
import { nearList, ONLY_NEAR } from "@/lib/present";

/** The list a results page shows: its mode (a type, this week, new, a search…), the shared filters and the keyword. */
export function archiveList(mode: string, q: string) {
  const group = mode.startsWith("group:") ? mode.slice(6) : null;
  if (group && ONLY_NEAR.has(group)) return nearList(S.activities.filter(a => typeGroupOf(a) === group && (group !== "jobs" || jobShown(a))));
  const base = group && group !== "all" ? pfActivities().filter(a => typeGroupOf(a) === group)
    : mode === "search" || group === "all" ? [...pfActivities()].sort((a, b) => activityTimestamp(a) - activityTimestamp(b))
    : mode === "new" ? newestActivities() : mode === "week" ? weekActivities() : recommendedActivities();
  return base.filter(a => matchesQuery(a, q));
}

/** Sort orders for a results page (2026-12-11). "relevant" keeps the page's own order (soonest, newest or best match).
 *  Rows without the value sorted on (no listed price, no map point, no date) go to the end rather than being guessed. */
export const SORTS = ["relevant", "soon", "priceLow", "priceHigh", "near", "newest", "friends"] as const;
export type SortKey = typeof SORTS[number];
const priceNum = (a: any) => (a.price == null || a.price === "" || isNaN(Number(a.price)) ? null : Number(a.price));
const lastIfNull = (x: number | null, y: number | null) => (x == null ? (y == null ? 0 : 1) : y == null ? -1 : x - y);
export function sortActivities(list: any[], key: SortKey) {
  if (key === "relevant") return list;
  const out = [...list];
  const cmp: Record<string, (a: any, b: any) => number> = {
    soon: (a, b) => lastIfNull(isFinite(activityTimestamp(a)) ? activityTimestamp(a) : null, isFinite(activityTimestamp(b)) ? activityTimestamp(b) : null),
    priceLow: (a, b) => lastIfNull(priceNum(a), priceNum(b)),
    priceHigh: (a, b) => lastIfNull(priceNum(a) == null ? null : -priceNum(a)!, priceNum(b) == null ? null : -priceNum(b)!),
    near: (a, b) => lastIfNull(distanceKm(a), distanceKm(b)),
    newest: (a, b) => (Date.parse(b.created_at || "") || 0) - (Date.parse(a.created_at || "") || 0),
    friends: (a, b) => (S.followedFavoritesByActivity.get(b.id)?.length || 0) - (S.followedFavoritesByActivity.get(a.id)?.length || 0)
  };
  return out.sort(cmp[key]);
}

/** What the pill under the title says about the current search: keyword · place · days · price. */
function searchSummary(t: any, q: string) {
  const pf = S.pf;
  const parts: string[] = [];
  if (q) parts.push(`"${q}"`);
  parts.push(pf.radius != null ? `${t.sxNearMe} · ${t.mapKm(pf.radius)}` : pf.places.length ? pf.places.join(", ") : t.sxAnywhere);
  parts.push(pf.days.length ? [...pf.days].sort().map((d: number) => t.dayShort[d]).join(" ") : t.sxAnyDay);
  if (pf.free) parts.push(t.priceFree); else if (pf.priceMax != null) parts.push(t.priceUpTo(pf.priceMax));
  return parts.join(" · ");
}

/** What stands above the jobs and the volunteering lists instead of the search and the filters. */
function NearOnly({ list, on, onToggle }: { list: any[]; on: boolean; onToggle: () => void }) {
  const t = useT();
  const note = !on ? "" : !S.userLoc ? t.nearNoLoc : list.some(a => !hasCoords(a)) ? t.nearNoPlace : "";
  return (
    <View className="gap-2.5">
      <View className="flex-row items-center justify-between gap-2">
        <Chip small icon="locate" on={on} label={t.nearMe} trackAs="quick_near_me" onClick={onToggle} />
        <Text weight="700" size={13} className="text-ink-soft">{t.groupCount(list.length)}</Text>
      </View>
      {note ? <Text size={12.5} className="text-ink-soft">{note}</Text> : null}
    </View>
  );
}

/** A results page, laid out like Airbnb's: back, a pill that reopens the search, the filters button, quick chips, the list. */
export default function Archive() {
  const t = useT(); const pal = useCol();
  const mode: string = S.params.mode || "all";
  const q: string = (S.params.q || "").trim();
  const group = mode.startsWith("group:") ? mode.slice(6) : null;
  const title = group === "all" ? t.groupAll : group ? t.groupTitle[group] : mode === "search" ? t.searchResultsTitle
    : mode === "new" ? t.newSectionTitle : mode === "week" ? t.weekSectionTitle : t.recommendedSectionTitle;
  const onlyNear = !!group && ONLY_NEAR.has(group); // jobs and volunteering: "near me" is the only filter
  const [sort, setSort] = useState<SortKey>("relevant");
  const [sortOpen, setSortOpen] = useState(false);
  const sorts = SORTS.filter(k => k !== "friends" || !S.isGuest);
  const pickSort = (k: SortKey) => {
    setSort(k); setSortOpen(false); logUserEvent("filter");
    if (k === "near" && S.locStatus !== "granted") requestLocation();
  };
  const list = sortActivities(archiveList(mode, q), onlyNear ? "relevant" : sort);
  const pf = S.pf;
  const nActive = pfActive();
  const weekend = pf.days.length === 2 && pf.days.includes(5) && pf.days.includes(6);
  const cats = categoryOrder().filter(c => c !== group).filter(c => (group && group !== "all" ? S.activities.some(a => a.category === c && typeGroupOf(a) === group) : true));

  const openSearch = () => { S.filterSheetOpen = true; notify(); };
  const openFilters = () => { S.filtersOpen = true; notify(); };
  const toggleWeekend = () => { pf.days = weekend ? [] : [5, 6]; logUserEvent("filter"); notify(); };
  const toggleNear = () => {
    if (pf.radius != null) { pfSetRadius(null); return; }
    pf.places = []; pf.originMode = "me";
    if (S.locStatus !== "granted") requestLocation();
    pfSetRadius(5);
  };

  return (
    <View className="gap-3.5">
      <View className="flex-row items-center gap-2.5">
        <Pressable trackFrom="Archive" accessibilityRole="button" accessibilityLabel={t.backBtn} trackAs="back" onPress={() => back("home")} hitSlop={6}
          className="size-11 items-center justify-center rounded-full border border-border bg-card" style={SHADOW.card}>
          <Icon name={isRtl() ? "chevron" : "chevronBack"} size={20} color={pal.ink} strokeWidth={2.4} />
        </Pressable>
        {onlyNear ? <Text display weight="800" size={22} numberOfLines={1} className="min-w-0 flex-1">{title}</Text> : <>
        <Pressable trackFrom="Archive" accessibilityRole="search" accessibilityLabel={`${title}. ${t.searchStart}`} trackAs="search" onPress={openSearch}
          className="min-h-[56px] min-w-0 flex-1 items-center justify-center rounded-full border border-border bg-card px-4 py-2 active:opacity-90" style={SHADOW.pill}>
          <Text display weight="700" size={15} numberOfLines={1} className="text-ink">{title}</Text>
          <Text size={12} numberOfLines={1} className="text-ink-soft">{searchSummary(t, q)}</Text>
        </Pressable>
        <Pressable trackFrom="Archive" accessibilityRole="button" accessibilityLabel={nActive ? t.filterCount(nActive) : t.filtersTitle} trackAs="filters" onPress={openFilters}
          className="size-11 items-center justify-center rounded-full border bg-card" style={[SHADOW.card, { borderColor: nActive ? pal.ink : pal.line }]}>
          <Icon name="filter" size={19} color={pal.ink} />
          {nActive > 0 && (
            <View className="absolute -top-1 h-5 min-w-5 items-center justify-center rounded-full px-[5px]" style={{ end: -4, backgroundColor: pal.accent }}>
              <Text display weight="800" size={11} style={{ color: pal["accent-ink"] }}>{nActive}</Text>
            </View>
          )}
        </Pressable></>}
      </View>

      {onlyNear ? <NearOnly list={list} on={pf.radius != null} onToggle={toggleNear} /> : <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
        <Chip small icon="coin" on={pf.free} label={t.priceFree} trackAs="quick_free" onClick={() => pfSetPrice(!pf.free, null)} />
        <Chip small icon="sun" on={weekend} label={t.sxWeekend} trackAs="quick_weekend" onClick={toggleWeekend} />
        <Chip small icon="locate" on={pf.radius != null} label={t.sxNearMe} trackAs="quick_near_me" onClick={toggleNear} />
        {cats.map(c => <Chip small key={c} cat={c} on={pf.cats.includes(c)} label={t.categories[c] || c} trackAs="quick_category" onClick={() => pfToggle("cats", c)} />)}
      </ScrollView>
      <PfTags />

      <View className="flex-row items-center justify-between gap-2">
        <Text weight="700" size={13} className="text-ink-soft">{t.groupCount(list.length)}</Text>
        <Pressable trackFrom="Archive" accessibilityRole="button" accessibilityState={{ expanded: sortOpen }} accessibilityLabel={`${t.sortBtn}: ${t.sortNames[sort]}`}
          trackAs="sort" onPress={() => setSortOpen(o => !o)} hitSlop={6}
          className="h-9 flex-row items-center gap-1.5 rounded-full border bg-card px-3.5" style={{ borderColor: sort !== "relevant" ? pal.ink : pal.line }}>
          <Icon name="sort" size={16} color={pal.ink} />
          <Text weight="700" size={13} numberOfLines={1}>{sort === "relevant" ? t.sortBtn : t.sortNames[sort]}</Text>
          <Icon name="chevronDown" size={14} color={pal.ink} strokeWidth={2.2} />
        </Pressable>
      </View>
      {sortOpen && (
        <View accessibilityRole="radiogroup" className="overflow-hidden rounded-2xl border border-border bg-card" style={SHADOW.card}>
          {sorts.map((k, i) => (
            <Pressable trackFrom="Archive" key={k} accessibilityRole="radio" accessibilityState={{ checked: sort === k }} trackAs={"sort_" + k} onPress={() => pickSort(k)}
              className={"flex-row items-center justify-between px-4 py-3 active:opacity-70" + (i ? " border-t border-border" : "")}>
              <Text weight={sort === k ? "700" : "400"} size={14.5}>{t.sortNames[k]}</Text>
              {sort === k ? <Icon name="check" size={18} color={pal.accent} strokeWidth={2.4} /> : null}
            </Pressable>
          ))}
          {sort === "near" && S.locStatus !== "granted" ? <Text size={12.5} className="px-4 pb-3 text-ink-soft">{t.sortNeedsLoc}</Text> : null}
        </View>
      )}
      {!sortOpen && sort === "near" && S.locStatus !== "granted" ? <Text size={12.5} className="text-ink-soft">{t.sortNeedsLoc}</Text> : null}
      </>}
      <View className="w-full gap-2.5">
        {S.activitiesStatus !== "ready" ? <View className="mt-[26px]"><DataNotice /></View>
          : !list.length ? (
            <EmptyState scene="noResults" body={t.emptyStateMsg}>
              <Pressable trackFrom="Archive" accessibilityRole="button" trackAs="empty_filters" onPress={openFilters} className="rounded-full bg-accent px-5 py-2.5 active:opacity-80">
                <Text display weight="700" size={14} className="text-primary">{t.filtersTitle}</Text>
              </Pressable>
            </EmptyState>)
          : list.map(a => <FavRow key={a.id} a={a} readOnly={S.isGuest} />)}
      </View>
    </View>
  );
}
