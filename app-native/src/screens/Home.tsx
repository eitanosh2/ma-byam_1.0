import { useState } from "react";
import { Pressable, View } from "react-native";
import { useT, go, logUserEvent, recommendedActivities, weekActivities, newestActivities, pfActivities,
  categoryOrder, POSTS_MAX, isRtl, S } from "@/lib/app";
import { activityTimestamp } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { SearchBar } from "@/components/home/SearchBar";
import { Chip, ChipRow } from "@/components/home/Chip";
import { FilterButton, PfTags } from "@/components/home/PfBar";
import { DataNotice } from "@/components/home/DataNotice";
import { PostCarousel } from "@/components/home/PostCarousel";
import { LocPrompt } from "@/components/FilterSheet";
import { ListingCard } from "@/components/activity/ListingCard";
import { useCol } from "@/lib/home";

let homeCategory: string | null = null; // survives leaving Home, like the legacy homeState

/** A row title that is itself the way to the archive, with the arrow right after it. */
function Section({ title, mode, children }: { title: string; mode: "all" | "week" | "new" | "jobs" | "volunteer"; children: React.ReactNode }) {
  const t = useT(); const pal = useCol();
  return (
    <View className="w-full gap-3">
      <Pressable accessibilityRole="button" accessibilityHint={t.seeAll} onPress={() => go("archive", { mode })} hitSlop={6}
        className="flex-row items-center gap-1 self-start active:opacity-70">
        <Text display weight="700" size={19} className="text-ink">{title}</Text>
        <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal.ink} strokeWidth={2.4} />
      </Pressable>
      {children}
    </View>
  );
}

/** Home: the search pill, three rows of cards, then every activity as a big card. The map is the floating button (MapFab). */
export default function Home() {
  const t = useT();
  const [q, setQ] = useState("");
  const [, bump] = useState(0);
  const noData = S.activitiesStatus !== "ready";
  const ofType = (k: string) => pfActivities().filter(a => a.activity_type === k).sort((a, b) => activityTimestamp(a) - activityTimestamp(b)).slice(0, POSTS_MAX);
  const jobs = noData ? [] : ofType("job"); const volunteer = noData ? [] : ofType("volunteer");

  // Native difference: the web goes to the archive on the first typed character; on a phone that would dismiss the keyboard, so it goes on submit.
  const onSubmit = () => {
    const s = q.trim();
    if (s) { logUserEvent("search"); setQ(""); go("archive", { mode: "all", q: s }); }
  };

  const list = noData ? [] : pfActivities().filter(a => !homeCategory || a.category === homeCategory)
    .sort((a, b) => activityTimestamp(a) - activityTimestamp(b));
  const pickCategory = (c: string | null) => {
    homeCategory = homeCategory === c ? null : c;
    if (homeCategory) logUserEvent("filter");
    bump(x => x + 1);
  };

  return (
    <View className="gap-7 pb-16">
      <View className="gap-3">
        <View className="flex-row items-center gap-2.5">
          <SearchBar value={q} onChange={setQ} onSubmit={onSubmit} placeholder={t.searchPlaceholder} label={t.searchPlaceholder} />
          <FilterButton />
        </View>
        <PfTags />
        <LocPrompt />
      </View>

      {noData ? <DataNotice /> : (
        <>
          <Section title={t.recommendedSectionTitle} mode="all"><PostCarousel list={recommendedActivities().slice(0, POSTS_MAX)} /></Section>
          <Section title={t.weekSectionTitle} mode="week"><PostCarousel list={weekActivities().slice(0, POSTS_MAX)} /></Section>
          <Section title={t.newSectionTitle} mode="new"><PostCarousel list={newestActivities().slice(0, POSTS_MAX)} /></Section>
          {jobs.length ? <Section title={t.jobsSectionTitle} mode="jobs"><PostCarousel list={jobs} /></Section> : null}
          {volunteer.length ? <Section title={t.volunteerSectionTitle} mode="volunteer"><PostCarousel list={volunteer} /></Section> : null}
          <View className="w-full gap-4 border-t border-border pt-6">
            <Text display weight="700" size={19} className="text-ink">{t.homeAllTitle}</Text>
            <ChipRow label={t.filterInterest}>
              <Chip on={homeCategory === null} label={t.chipAll} onClick={() => pickCategory(null)} />
              {categoryOrder().map(c => <Chip key={c} on={homeCategory === c} label={t.categories[c] || c} onClick={() => pickCategory(c)} />)}
            </ChipRow>
            <View className="w-full gap-7">
              {list.length ? list.map(a => <ListingCard key={a.id} a={a} />) : <Text size={13.5} className="px-0.5 py-5 text-ink-faint">{t.emptyStateMsg}</Text>}
            </View>
          </View>
        </>
      )}
    </View>
  );
}
