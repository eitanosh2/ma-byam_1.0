import { useEffect, useRef, useState } from "react";
import { Animated, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, goRoot, logUserEvent, awardAchievements, baseFavorites, categoryOrder, topicsForCategory,
  matchesQuery, sortFavorites } from "@/lib/app";
import { CATEGORY_COLOR } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { EmptyState, Scene } from "@/components/ui/empty-state";
import { ScreenTitle, SectionTitle } from "@/components/ui/headings";
import { SearchBar } from "@/components/home/SearchBar";
import { Chip, ChipRow } from "@/components/home/Chip";
import { FavRow } from "@/components/activity/FavRow";
import { useCol } from "@/lib/home";
import { SHADOW } from "@/lib/ui";

// Filter state outlives the screen, as in the legacy favState.
const favState = { q: "", category: null as string | null, topic: null as string | null, sort: "soonest" };
// Row heights, so a row that was just un-saved can collapse from the height it had.
const heights = new Map<string, number>();

/** A row that was just un-saved collapses in place (everything above the thumb keeps its position), then goes. */
function Collapsing({ a }: { a: any }) {
  const h = useRef(new Animated.Value(heights.get(a.id) || 110)).current;
  const o = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(h, { toValue: -10, duration: 220, useNativeDriver: false }),
      Animated.timing(o, { toValue: 0, duration: 180, useNativeDriver: false }),
    ]).start();
  }, []);
  return <Animated.View style={{ height: h, opacity: o, overflow: "hidden" }}><FavRow a={a} readOnly /></Animated.View>;
}

export default function Favorites() {
  const t = useT(); const pal = useCol();
  const [, bump] = useState(0);
  const rerender = () => bump(x => x + 1);
  const all = baseFavorites();

  const categoriesPresent = new Set(all.map(a => a.category));
  if (favState.category && !categoriesPresent.has(favState.category)) { favState.category = null; favState.topic = null; }

  const visible = sortFavorites(all.filter(a => matchesQuery(a, favState.q.trim())
    && (!favState.category || a.category === favState.category)
    && (!favState.topic || (a.topics || []).includes(favState.topic))), favState.sort);

  // Removed rows stay for the length of their collapse, at the position they had.
  const prev = useRef<any[]>(visible);
  const [ghosts, setGhosts] = useState<{ a: any; at: number }[]>([]);
  useEffect(() => {
    const ids = new Set(visible.map(a => a.id));
    const gone = prev.current.map((a, i) => ({ a, at: i })).filter(x => !ids.has(x.a.id) && S.activities.some(b => b.id === x.a.id) && !S.favoriteIds.has(x.a.id));
    prev.current = visible;
    if (!gone.length) return;
    setGhosts(g => [...g, ...gone]);
    setTimeout(() => setGhosts(g => g.filter(x => !gone.includes(x))), 240);
  });
  const shown: React.ReactNode[] = visible.map(a => (
    <View key={a.id} onLayout={e => heights.set(a.id, e.nativeEvent.layout.height)}><FavRow a={a} /></View>
  ));
  [...ghosts].sort((x, y) => x.at - y.at).forEach(g => shown.splice(Math.min(g.at, shown.length), 0, <Collapsing key={"g" + g.a.id} a={g.a} />));

  const inCat = (c: string) => all.filter(a => a.category === c);
  const topics = favState.category ? topicsForCategory(all, favState.category) : [];
  const pool = favState.category ? inCat(favState.category) : [];
  const clear = () => { favState.q = ""; favState.category = null; favState.topic = null; rerender(); };
  const [sortOpen, setSortOpen] = useState(false);
  const sorts = [["soonest", t.favSortSoonest], ["recent", t.favSortRecent], ["category", t.favSortCategory], ["name", t.favSortName]] as const;

  return (
    <View className="gap-[22px]">
      <ScreenTitle>{t.favoritesTitle}</ScreenTitle>

      {!all.length ? (
        <EmptyState scene="favorites" height={130} title={t.favEmptyTitle} body={t.favEmptyNoFavoritesMsg}>
          <Pressable trackFrom="Favorites" accessibilityRole="button" trackAs="empty_explore" onPress={() => goRoot("home")} className="min-h-[54px] w-[260px] items-center justify-center rounded-full bg-primary px-[22px] py-3.5 active:opacity-90">
            <Text display weight="700" size={16} className="text-primary-foreground">{t.favEmptyNoFavoritesCta}</Text>
          </Pressable>
        </EmptyState>
      ) : (
        <>
          <View className="w-full gap-3.5">
            <SearchBar value={favState.q} onChange={v => { favState.q = v; if (v.trim()) logUserEvent("search"); rerender(); }} placeholder={t.searchPlaceholder} label={t.searchPlaceholder} />
            <ChipRow label={t.filterInterest}>
              <Chip icon="heart" on={favState.category === null} label={`${t.chipAll} (${all.length})`} trackAs="category_all" onClick={() => { favState.category = null; favState.topic = null; rerender(); }} />
              {categoryOrder().filter(c => categoriesPresent.has(c)).map(c => (
                <Chip key={c} on={favState.category === c} label={`${t.categories[c] || c} (${inCat(c).length})`} cat={c}
                  trackAs="category" onClick={() => { favState.category = favState.category === c ? null : c; favState.topic = null; if (favState.category) logUserEvent("filter"); rerender(); }} />
              ))}
            </ChipRow>
            {topics.length > 0 && (
              <ChipRow label={t.topicsAllChip}>
                <Chip small on={favState.topic === null} label={`${t.topicsAllChip} (${pool.length})`} trackAs="topic_all" onClick={() => { favState.topic = null; rerender(); }} />
                {topics.map(x => (
                  <Chip key={x} small on={favState.topic === x} label={`${x} (${pool.filter(a => (a.topics || []).includes(x)).length})`}
                    trackAs="topic" onClick={() => { favState.topic = favState.topic === x ? null : x; if (favState.topic) logUserEvent("filter"); rerender(); }} />
                ))}
              </ChipRow>
            )}
            {/* The sort: one quiet button at the end of a row that shows the count; it opens a short list of the four orders. */}
            <View className="w-full" style={{ zIndex: 20 }}>
              <View className="flex-row items-center justify-between">
                <Text size={13} weight="600" className="text-ink-soft">{t.sxPlaceCount(visible.length)}</Text>
                <Pressable trackFrom="Favorites" accessibilityRole="button" accessibilityLabel={t.favSortLabel} accessibilityState={{ expanded: sortOpen }} trackAs="sort" onPress={() => setSortOpen(o => !o)}
                  className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3.5 active:opacity-80" style={{ height: 36 }}>
                  <Icon name="sort" size={15} color={pal.ink} strokeWidth={2.2} />
                  <Text size={13} weight="700" className="text-ink">{(sorts.find(([v]) => v === favState.sort) || sorts[0])[1]}</Text>
                  <View style={{ transform: [{ rotate: sortOpen ? "180deg" : "0deg" }] }}><Icon name="chevronDown" size={14} color={pal["ink-soft"]} strokeWidth={2.4} /></View>
                </Pressable>
              </View>
              {sortOpen && (
                <View className="rounded-2xl border border-border bg-card p-1.5" style={[SHADOW.card, { marginTop: 8, alignSelf: "flex-end", width: 240 }]}>
                  {sorts.map(([v, label], i) => (
                    <Pressable trackFrom="Favorites" key={v} accessibilityRole="button" accessibilityState={{ selected: favState.sort === v }}
                      trackAs={"sort_" + v} onPress={() => { favState.sort = v; setSortOpen(false); rerender(); }}
                      className="flex-row items-center justify-between gap-3 rounded-xl px-3 py-2.5 active:opacity-70" style={favState.sort === v ? { backgroundColor: pal["accent-wash"] } : undefined}>
                      <Text size={14} weight={favState.sort === v ? "700" : "400"} className={favState.sort === v ? "text-primary" : "text-ink"}>{label}</Text>
                      {favState.sort === v ? <Icon name="check" size={16} color={pal.accent} strokeWidth={2.6} /> : null}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>
          {!visible.length && !ghosts.length ? (
            <EmptyState scene="noResults" body={t.emptyStateMsg}>
              <Pressable trackFrom="Favorites" accessibilityRole="button" trackAs="clear_filters" onPress={clear} className="min-h-[50px] w-[220px] items-center justify-center rounded-full bg-accent px-[22px] py-3 active:opacity-80">
                <Text display weight="700" size={16} className="text-primary">{t.clearFiltersBtn}</Text>
              </Pressable>
            </EmptyState>
          ) : <View className="w-full gap-2.5">{shown}</View>}
        </>
      )}
    </View>
  );
}
