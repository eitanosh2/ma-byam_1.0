import { Pressable, ScrollView, View } from "react-native";
import { S, useT, back, notify, logUserEvent, newestActivities, weekActivities, recommendedActivities, categoryOrder,
  matchesQuery, isRtl, pfActivities, pfActive, pfToggle, pfSetPrice, pfSetRadius, typeGroupOf, requestLocation } from "@/lib/app";
import { activityTimestamp } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { Chip } from "@/components/home/Chip";
import { PfTags } from "@/components/home/PfBar";
import { DataNotice } from "@/components/home/DataNotice";
import { FavRow } from "@/components/activity/FavRow";
import { useCol } from "@/lib/home";
import { SHADOW } from "@/lib/ui";

/** The list a results page shows: its mode (a type, this week, new, a search…), the shared filters and the keyword. */
export function archiveList(mode: string, q: string) {
  const group = mode.startsWith("group:") ? mode.slice(6) : null;
  const base = group && group !== "all" ? pfActivities().filter(a => typeGroupOf(a) === group)
    : mode === "search" || group === "all" ? [...pfActivities()].sort((a, b) => activityTimestamp(a) - activityTimestamp(b))
    : mode === "new" ? newestActivities() : mode === "week" ? weekActivities() : recommendedActivities();
  return base.filter(a => matchesQuery(a, q));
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

/** A results page, laid out like Airbnb's: back, a pill that reopens the search, the filters button, quick chips, the list. */
export default function Archive() {
  const t = useT(); const pal = useCol();
  const mode: string = S.params.mode || "all";
  const q: string = (S.params.q || "").trim();
  const group = mode.startsWith("group:") ? mode.slice(6) : null;
  const title = group === "all" ? t.groupAll : group ? t.groupTitle[group] : mode === "search" ? t.searchResultsTitle
    : mode === "new" ? t.newSectionTitle : mode === "week" ? t.weekSectionTitle : t.recommendedSectionTitle;
  const list = archiveList(mode, q);
  const pf = S.pf;
  const nActive = pfActive();
  const weekend = pf.days.length === 2 && pf.days.includes(5) && pf.days.includes(6);
  const cats = categoryOrder().filter(c => (group && group !== "all" ? S.activities.some(a => a.category === c && typeGroupOf(a) === group) : true));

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
        <Pressable accessibilityRole="button" accessibilityLabel={t.backBtn} onPress={() => back("home")} hitSlop={6}
          className="size-11 items-center justify-center rounded-full border border-border bg-card" style={SHADOW.card}>
          <Icon name={isRtl() ? "chevron" : "chevronBack"} size={20} color={pal.ink} strokeWidth={2.4} />
        </Pressable>
        <Pressable accessibilityRole="search" accessibilityLabel={`${title}. ${t.searchStart}`} onPress={openSearch}
          className="min-h-[56px] min-w-0 flex-1 items-center justify-center rounded-full border border-border bg-card px-4 py-2 active:opacity-90" style={SHADOW.pill}>
          <Text display weight="700" size={15} numberOfLines={1} className="text-ink">{title}</Text>
          <Text size={12} numberOfLines={1} className="text-ink-soft">{searchSummary(t, q)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={nActive ? t.filterCount(nActive) : t.filtersTitle} onPress={openFilters}
          className="size-11 items-center justify-center rounded-full border bg-card" style={[SHADOW.card, { borderColor: nActive ? pal.ink : pal.line }]}>
          <Icon name="filter" size={19} color={pal.ink} />
          {nActive > 0 && (
            <View className="absolute -top-1 h-5 min-w-5 items-center justify-center rounded-full px-[5px]" style={{ end: -4, backgroundColor: pal.ink }}>
              <Text display weight="800" size={11} style={{ color: pal.bg }}>{nActive}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
        <Chip small on={pf.free} label={t.priceFree} onClick={() => pfSetPrice(!pf.free, null)} />
        <Chip small on={weekend} label={t.sxWeekend} onClick={toggleWeekend} />
        <Chip small on={pf.radius != null} label={t.sxNearMe} onClick={toggleNear} />
        {cats.map(c => <Chip small key={c} on={pf.cats.includes(c)} label={t.categories[c] || c} onClick={() => pfToggle("cats", c)} />)}
      </ScrollView>
      <PfTags />

      <Text weight="700" size={13} className="text-ink-soft">{t.groupCount(list.length)}</Text>
      <View className="w-full gap-2.5">
        {S.activitiesStatus !== "ready" ? <View className="mt-[26px]"><DataNotice /></View>
          : !list.length ? (
            <View className="w-full items-center px-6 py-10">
              <Text className="text-center text-ink-soft">{t.emptyStateMsg}</Text>
              <Pressable accessibilityRole="button" onPress={openFilters} className="mt-3.5 rounded-full border border-input bg-card px-[18px] py-2">
                <Text display weight="700" size={14} className="text-ink">{t.filtersTitle}</Text>
              </Pressable>
            </View>)
          : list.map(a => <FavRow key={a.id} a={a} readOnly={S.isGuest} />)}
      </View>
    </View>
  );
}
