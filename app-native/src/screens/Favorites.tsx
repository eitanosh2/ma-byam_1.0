import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { S, useT, goRoot, logUserEvent, awardAchievements, baseFavorites, categoryOrder, topicsForCategory,
  matchesQuery, sortFavorites } from "@/lib/app";
import { CATEGORY_COLOR } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { SearchBar } from "@/components/home/SearchBar";
import { Chip, ChipRow } from "@/components/home/Chip";
import { FavRow } from "@/components/activity/FavRow";
import { useCol } from "@/lib/home";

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
  const sorts = [["soonest", t.favSortSoonest], ["recent", t.favSortRecent], ["category", t.favSortCategory], ["name", t.favSortName]] as const;

  return (
    <View className="gap-[22px]">
      <Text display weight="800" size={29} className="text-ink">{t.favoritesTitle}</Text>

      {!all.length ? (
        <View className="w-full items-center gap-3.5 px-5 pb-[30px] pt-[46px]">
          <View className="mb-0.5 size-[58px] items-center justify-center rounded-[18px] bg-accent"><Icon name="heart" size={24} color={pal.accent} /></View>
          <Text display weight="800" size={22} className="text-center text-ink">{t.favEmptyTitle}</Text>
          <Text size={15} className="max-w-[300px] text-center text-ink-soft">{t.favEmptyNoFavoritesMsg}</Text>
          <Pressable accessibilityRole="button" onPress={() => goRoot("home")} className="mt-1.5 min-h-[54px] w-full max-w-[260px] items-center justify-center rounded-full bg-primary px-[22px] py-3.5">
            <Text display weight="700" size={16} className="text-primary-foreground">{t.favEmptyNoFavoritesCta}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View className="w-full gap-3.5">
            <SearchBar value={favState.q} onChange={v => { favState.q = v; if (v.trim()) logUserEvent("search"); rerender(); }} placeholder={t.searchPlaceholder} label={t.searchPlaceholder} />
            <ChipRow label={t.filterInterest}>
              <Chip on={favState.category === null} label={`${t.chipAll} (${all.length})`} onClick={() => { favState.category = null; favState.topic = null; rerender(); }} />
              {categoryOrder().filter(c => categoriesPresent.has(c)).map(c => (
                <Chip key={c} on={favState.category === c} label={`${t.categories[c] || c} (${inCat(c).length})`} color={CATEGORY_COLOR[c]}
                  onClick={() => { favState.category = favState.category === c ? null : c; favState.topic = null; if (favState.category) logUserEvent("filter"); rerender(); }} />
              ))}
            </ChipRow>
            {topics.length > 0 && (
              <ChipRow label={t.topicsAllChip}>
                <Chip small on={favState.topic === null} label={`${t.topicsAllChip} (${pool.length})`} onClick={() => { favState.topic = null; rerender(); }} />
                {topics.map(x => (
                  <Chip key={x} small on={favState.topic === x} label={`${x} (${pool.filter(a => (a.topics || []).includes(x)).length})`}
                    onClick={() => { favState.topic = favState.topic === x ? null : x; if (favState.topic) logUserEvent("filter"); rerender(); }} />
                ))}
              </ChipRow>
            )}
            {/* Native difference: the sort is a row of chips (the web uses a dropdown) */}
            <View className="w-full gap-2">
              <Text size={13} weight="600" className="text-ink-soft">{t.favSortLabel}</Text>
              <ChipRow label={t.favSortLabel}>
                {sorts.map(([v, label]) => (
                  <Chip key={v} small on={favState.sort === v} label={label} onClick={() => { favState.sort = v; awardAchievements(["organized"]); rerender(); }} />
                ))}
              </ChipRow>
            </View>
          </View>
          {!visible.length && !ghosts.length ? (
            <View className="w-full items-center gap-3.5 px-5 pb-[30px] pt-[46px]">
              <View className="mb-0.5 size-[58px] items-center justify-center rounded-[18px] bg-accent"><Icon name="search" size={24} color={pal.accent} /></View>
              <Text size={15} className="max-w-[300px] text-center text-ink-soft">{t.emptyStateMsg}</Text>
              <Pressable accessibilityRole="button" onPress={clear} className="mt-1.5 min-h-[54px] w-full max-w-[220px] items-center justify-center rounded-full border-[1.5px] border-input bg-card px-[22px] py-3.5">
                <Text display weight="700" size={16} className="text-ink">{t.clearFiltersBtn}</Text>
              </Pressable>
            </View>
          ) : <View className="w-full gap-2.5">{shown}</View>}
        </>
      )}
    </View>
  );
}
