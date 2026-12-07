import { useEffect, useRef, useState } from "react";
import { S, useT, goRoot, logUserEvent, awardAchievements, baseFavorites, categoryOrder, topicsForCategory,
  matchesQuery, sortFavorites } from "@/lib/app";
import { CATEGORY_COLOR } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { SearchBar } from "@/components/home/SearchBar";
import { Chip, ChipRow } from "@/components/home/Chip";
import { FavRow } from "@/components/activity/FavRow";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fs } from "@/lib/home";

// Filter state outlives the screen, as in the legacy favState.
const favState = { q: "", category: null as string | null, topic: null as string | null, sort: "soonest" };

/** A row that was just un-saved collapses in place (everything above the thumb keeps its position), then goes. */
function Collapsing({ a }: { a: any }) {
  const [shut, setShut] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setShut(true)); return () => cancelAnimationFrame(id); }, []);
  return (
    <div style={{ display: "grid", gridTemplateRows: shut ? "0fr" : "1fr", opacity: shut ? 0 : 1, marginBlock: shut ? "-5px" : 0,
      transition: "grid-template-rows .22s var(--ease-out), opacity .18s var(--ease-out), margin .22s var(--ease-out)" }}>
      <div className="min-h-0 overflow-hidden"><FavRow a={a} readOnly /></div>
    </div>
  );
}

export default function Favorites() {
  const t = useT();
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
  const shown: React.ReactNode[] = visible.map(a => <FavRow key={a.id} a={a} />);
  [...ghosts].sort((x, y) => x.at - y.at).forEach(g => shown.splice(Math.min(g.at, shown.length), 0, <Collapsing key={"g" + g.a.id} a={g.a} />));

  const inCat = (c: string) => all.filter(a => a.category === c);
  const topics = favState.category ? topicsForCategory(all, favState.category) : [];
  const pool = favState.category ? inCat(favState.category) : [];
  const clear = () => { favState.q = ""; favState.category = null; favState.topic = null; rerender(); };

  return (
    <div className="flex flex-col gap-[22px]">
      <header className="flex w-full items-end justify-between gap-3"><h1 className="display display-lg">{t.favoritesTitle}</h1></header>

      {!all.length ? (
        <div className="flex w-full flex-col items-center gap-3.5 px-5 pb-[30px] pt-[46px] text-center">
          <span className="mb-0.5 grid size-[58px] place-items-center rounded-[18px] bg-accent text-primary"><Icon name="heart" size="lg" /></span>
          <h2 className="display display-md">{t.favEmptyTitle}</h2>
          <p style={fs(15)} className="m-0 max-w-[30ch] leading-[1.6] text-ink-soft">{t.favEmptyNoFavoritesMsg}</p>
          <button type="button" onClick={() => goRoot("home")} style={fs(16)}
            className="mt-1.5 flex min-h-[54px] w-full max-w-[260px] items-center justify-center rounded-full bg-[var(--plate)] px-[22px] py-3.5 font-display font-bold text-[var(--plate-ink)]">{t.favEmptyNoFavoritesCta}</button>
        </div>
      ) : (
        <>
          <div className="flex w-full flex-col gap-3.5">
            <SearchBar value={favState.q} onChange={v => { favState.q = v; if (v.trim()) logUserEvent("search"); rerender(); }} placeholder={t.searchPlaceholder} label="Search favorites" />
            <ChipRow label="Filter by category">
              <Chip on={favState.category === null} label={`${t.chipAll} (${all.length})`} onClick={() => { favState.category = null; favState.topic = null; rerender(); }} />
              {categoryOrder().filter(c => categoriesPresent.has(c)).map(c => (
                <Chip key={c} on={favState.category === c} label={`${t.categories[c] || c} (${inCat(c).length})`} color={CATEGORY_COLOR[c]}
                  onClick={() => { favState.category = favState.category === c ? null : c; favState.topic = null; if (favState.category) logUserEvent("filter"); rerender(); }} />
              ))}
            </ChipRow>
            {topics.length > 0 && (
              <ChipRow label="Filter by topic">
                <Chip small on={favState.topic === null} label={`${t.topicsAllChip} (${pool.length})`} onClick={() => { favState.topic = null; rerender(); }} />
                {topics.map(x => (
                  <Chip key={x} small on={favState.topic === x} label={`${x} (${pool.filter(a => (a.topics || []).includes(x)).length})`}
                    onClick={() => { favState.topic = favState.topic === x ? null : x; if (favState.topic) logUserEvent("filter"); rerender(); }} />
                ))}
              </ChipRow>
            )}
            <div style={fs(13)} className="flex w-full items-center justify-between gap-2.5 font-semibold text-ink-soft">
              <label>{t.favSortLabel}</label>
              <Select value={favState.sort} onValueChange={v => { favState.sort = v; awardAchievements(["organized"]); rerender(); }}>
                <SelectTrigger className="h-10 min-w-[180px] rounded-[10px] bg-card" style={fs(14)}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {([["soonest", t.favSortSoonest], ["recent", t.favSortRecent], ["category", t.favSortCategory], ["name", t.favSortName]] as const)
                    .map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {!visible.length && !ghosts.length ? (
            <div className="flex w-full flex-col items-center gap-3.5 px-5 pb-[30px] pt-[46px] text-center">
              <span className="mb-0.5 grid size-[58px] place-items-center rounded-[18px] bg-accent text-primary"><Icon name="search" size="lg" /></span>
              <p style={fs(15)} className="m-0 max-w-[30ch] leading-[1.6] text-ink-soft">{t.emptyStateMsg}</p>
              <button type="button" onClick={clear} style={fs(16)} className="mt-1.5 min-h-[54px] w-full max-w-[220px] rounded-full border-[1.5px] border-input bg-card px-[22px] py-3.5 font-display font-bold text-ink">{t.clearFiltersBtn}</button>
            </div>
          ) : <div className="flex w-full flex-col gap-2.5">{shown}</div>}
        </>
      )}
    </div>
  );
}
