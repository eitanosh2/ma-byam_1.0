import { useState } from "react";
import { S, useT, back, logUserEvent, newestActivities, weekActivities, recommendedActivities, categoryOrder,
  topicsForCategory, matchesQuery } from "@/lib/app";
import { CATEGORY_COLOR } from "@/lib/format";
import { SearchBar } from "@/components/home/SearchBar";
import { Chip, ChipRow } from "@/components/home/Chip";
import { FilterButton, PfTags } from "@/components/home/PfBar";
import { DataNotice } from "@/components/home/DataNotice";
import { FavRow } from "@/components/activity/FavRow";
import { fs } from "@/lib/home";

export default function Archive() {
  const t = useT();
  const mode: string = S.params.mode || "all";
  const [q, setQ] = useState<string>(S.params.q || "");
  const [category, setCategory] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const rtl = document.documentElement.dir === "rtl";

  const title = mode === "new" ? t.newSectionTitle : mode === "week" ? t.weekSectionTitle : t.recommendedSectionTitle;
  const base = mode === "new" ? newestActivities() : mode === "week" ? weekActivities() : recommendedActivities();
  const list = base.filter(a => matchesQuery(a, q.trim()) && (!category || a.category === category) && (!topic || (a.topics || []).includes(topic)));
  const topics = category ? topicsForCategory(S.activities, category) : [];
  const clear = () => { setQ(""); setCategory(null); setTopic(null); };

  return (
    <div className="flex flex-col gap-3.5">
      <button type="button" onClick={() => back("home")} style={fs(13)} className="mb-1.5 self-start p-1 font-semibold text-ink-faint">
        {(rtl ? "› " : "‹ ") + t.homeTab}
      </button>
      <h1 className="display display-lg m-0 mt-1">{title}</h1>
      <div className="flex items-stretch gap-2.5">
        <SearchBar value={q} onChange={v => { setQ(v); if (v.trim()) logUserEvent("search"); }} placeholder={t.searchPlaceholder} label="Search" />
        <FilterButton />
      </div>
      <PfTags />
      <ChipRow label="Filter by category">
        <Chip on={category === null} label={t.chipAll} onClick={() => { setCategory(null); setTopic(null); }} />
        {categoryOrder().map(c => (
          <Chip key={c} on={category === c} label={t.categories[c] || c} color={CATEGORY_COLOR[c]}
            onClick={() => { const v = category === c ? null : c; setCategory(v); setTopic(null); if (v) logUserEvent("filter"); }} />
        ))}
      </ChipRow>
      {topics.length > 0 && (
        <ChipRow label="Filter by topic">
          <Chip small on={topic === null} label={t.topicsAllChip} onClick={() => setTopic(null)} />
          {topics.map(x => <Chip key={x} small on={topic === x} label={x} onClick={() => { const v = topic === x ? null : x; setTopic(v); if (v) logUserEvent("filter"); }} />)}
        </ChipRow>
      )}
      <div className="flex w-full flex-col gap-2.5">
        {S.activitiesStatus !== "ready" ? <div className="mt-[26px]"><DataNotice /></div>
          : !list.length ? (
            <div className="w-full px-6 py-10 text-center text-ink-soft">
              <p className="m-0">{t.emptyStateMsg}</p>
              <button type="button" onClick={clear} style={fs(14)} className="mt-3.5 rounded-full border-[1.5px] border-input bg-card px-[18px] py-2 font-display font-bold text-ink">{t.clearFiltersBtn}</button>
            </div>)
          : list.map(a => <FavRow key={a.id} a={a} readOnly={S.isGuest} />)}
      </div>
    </div>
  );
}
