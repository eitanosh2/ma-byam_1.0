import { useState } from "react";
import { Pressable, View } from "react-native";
import { S, useT, back, logUserEvent, newestActivities, weekActivities, pfActivities, recommendedActivities, categoryOrder,
  topicsForCategory, matchesQuery, isRtl } from "@/lib/app";
import { CATEGORY_COLOR } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { SearchBar } from "@/components/home/SearchBar";
import { Chip, ChipRow } from "@/components/home/Chip";
import { FilterButton, PfTags } from "@/components/home/PfBar";
import { DataNotice } from "@/components/home/DataNotice";
import { FavRow } from "@/components/activity/FavRow";

export default function Archive() {
  const t = useT();
  const mode: string = S.params.mode || "all";
  const [q, setQ] = useState<string>(S.params.q || "");
  const [category, setCategory] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);

  const title = mode === "jobs" ? t.jobsSectionTitle : mode === "volunteer" ? t.volunteerSectionTitle : mode === "new" ? t.newSectionTitle : mode === "week" ? t.weekSectionTitle : t.recommendedSectionTitle;
  const base = mode === "jobs" || mode === "volunteer" ? pfActivities().filter(a => a.activity_type === (mode === "jobs" ? "job" : "volunteer")) : mode === "new" ? newestActivities() : mode === "week" ? weekActivities() : recommendedActivities();
  const list = base.filter(a => matchesQuery(a, q.trim()) && (!category || a.category === category) && (!topic || (a.topics || []).includes(topic)));
  const topics = category ? topicsForCategory(S.activities, category) : [];
  const clear = () => { setQ(""); setCategory(null); setTopic(null); };

  return (
    <View className="gap-3.5">
      <Pressable accessibilityRole="button" onPress={() => back("home")} hitSlop={8} className="mb-1.5 self-start p-1">
        <Text size={13} weight="600" className="text-ink-faint">{(isRtl() ? "› " : "‹ ") + t.homeTab}</Text>
      </Pressable>
      <Text display weight="800" size={29} className="mt-1 text-ink">{title}</Text>
      <View className="flex-row items-stretch gap-2.5">
        <SearchBar value={q} onChange={v => { setQ(v); if (v.trim()) logUserEvent("search"); }} placeholder={t.searchPlaceholder} label={t.searchPlaceholder} />
        <FilterButton />
      </View>
      <PfTags />
      <ChipRow label={t.filterInterest}>
        <Chip on={category === null} label={t.chipAll} onClick={() => { setCategory(null); setTopic(null); }} />
        {categoryOrder().map(c => (
          <Chip key={c} on={category === c} label={t.categories[c] || c} color={CATEGORY_COLOR[c]}
            onClick={() => { const v = category === c ? null : c; setCategory(v); setTopic(null); if (v) logUserEvent("filter"); }} />
        ))}
      </ChipRow>
      {topics.length > 0 && (
        <ChipRow label={t.topicsAllChip}>
          <Chip small on={topic === null} label={t.topicsAllChip} onClick={() => setTopic(null)} />
          {topics.map(x => <Chip key={x} small on={topic === x} label={x} onClick={() => { const v = topic === x ? null : x; setTopic(v); if (v) logUserEvent("filter"); }} />)}
        </ChipRow>
      )}
      <View className="w-full gap-2.5">
        {S.activitiesStatus !== "ready" ? <View className="mt-[26px]"><DataNotice /></View>
          : !list.length ? (
            <View className="w-full items-center px-6 py-10">
              <Text className="text-center text-ink-soft">{t.emptyStateMsg}</Text>
              <Pressable accessibilityRole="button" onPress={clear} className="mt-3.5 rounded-full border border-input bg-card px-[18px] py-2">
                <Text display weight="700" size={14} className="text-ink">{t.clearFiltersBtn}</Text>
              </Pressable>
            </View>)
          : list.map(a => <FavRow key={a.id} a={a} readOnly={S.isGuest} />)}
      </View>
    </View>
  );
}
