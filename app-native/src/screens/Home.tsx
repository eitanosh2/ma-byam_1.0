import { useState } from "react";
import { Pressable, View } from "react-native";
import { S, useT, go, toast, logUserEvent, recommendedActivities, weekActivities, newestActivities, pfActivities,
  categoryOrder, POSTS_MAX, isRtl } from "@/lib/app";
import { displayNameOf, CATEGORY_COLOR, activityTimestamp } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { MiniAvatar } from "@/components/activity/MiniAvatar";
import { SearchBar } from "@/components/home/SearchBar";
import { Chip, ChipRow } from "@/components/home/Chip";
import { FilterButton, PfTags, MapButton } from "@/components/home/PfBar";
import { DataNotice } from "@/components/home/DataNotice";
import { PostCarousel } from "@/components/home/PostCarousel";
import { LocPrompt } from "@/components/FilterSheet";
import { FavRow } from "@/components/activity/FavRow";
import { useCol } from "@/lib/home";

let homeCategory: string | null = null; // survives leaving Home, like the legacy homeState

function Section({ title, mode, children }: { title: string; mode: "all" | "week" | "new"; children: React.ReactNode }) {
  const t = useT(); const pal = useCol();
  return (
    <View className="w-full gap-[7px]">
      <View className="w-full flex-row items-center justify-between gap-3">
        <Text display weight="800" size={17} className="text-ink">{title}</Text>
        <Pressable accessibilityRole="button" onPress={() => go("archive", { mode })} hitSlop={8} className="flex-row items-center gap-1 rounded-full px-2 py-1.5">
          <Text display weight="700" size={13} className="text-ink-soft">{t.seeAll}</Text>
          <Icon name={isRtl() ? "chevron" : "chevronBack"} size={15} color={pal["ink-soft"]} />
        </Pressable>
      </View>
      {children}
    </View>
  );
}

export default function Home() {
  const t = useT(); const pal = useCol();
  const [q, setQ] = useState("");
  const [, bump] = useState(0);
  const guest = S.isGuest;
  const name = guest ? t.guestName : displayNameOf(S.userProfile);
  const noData = S.activitiesStatus !== "ready";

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
    <View className="gap-3.5">
      <View className="w-full flex-row items-center justify-between gap-3">
        <Pressable accessibilityRole="button" onPress={() => go(guest ? "settings" : "profile")} className="flex-row items-center gap-[11px]">
          <MiniAvatar u={guest ? { username: name } : S.userProfile} force size={42} />
          <View className="min-w-0 gap-px">
            <Text size={12} weight="600" className="text-ink-faint">{t.homeHi}</Text>
            <Text display weight="700" size={16} numberOfLines={1} className="max-w-[180px] text-ink">{name}</Text>
          </View>
        </Pressable>
        {!guest && (
          <Pressable accessibilityRole="button" accessibilityLabel={t.messagesLabel} onPress={() => toast(t.messagesSoon)}
            className="size-11 items-center justify-center rounded-[14px] border-[1.5px] border-border bg-card">
            <Icon name="bell" color={pal.ink} />
          </Pressable>
        )}
      </View>

      <Text display weight="800" size={29} className="mt-1 text-ink">{guest ? t.homeHeadlineGuest : t.homeHeadline}</Text>

      <View className="flex-row items-stretch gap-2.5">
        <SearchBar value={q} onChange={setQ} onSubmit={onSubmit} placeholder={t.searchPlaceholder} label={t.searchPlaceholder} />
        <FilterButton />
      </View>
      <MapButton />
      <PfTags />
      <LocPrompt />

      {noData ? <View className="mt-[26px]"><DataNotice /></View> : (
        <>
          <Section title={t.recommendedSectionTitle} mode="all"><PostCarousel list={recommendedActivities().slice(0, POSTS_MAX)} /></Section>
          <Section title={t.weekSectionTitle} mode="week"><PostCarousel list={weekActivities().slice(0, POSTS_MAX)} /></Section>
          <Section title={t.newSectionTitle} mode="new"><PostCarousel list={newestActivities().slice(0, POSTS_MAX)} /></Section>
          <View className="w-full gap-3">
            <ChipRow label={t.filterInterest}>
              <Chip on={homeCategory === null} label={t.chipAll} onClick={() => pickCategory(null)} />
              {categoryOrder().map(c => <Chip key={c} on={homeCategory === c} label={t.categories[c] || c} color={CATEGORY_COLOR[c]} onClick={() => pickCategory(c)} />)}
            </ChipRow>
            <View className="w-full gap-2.5">
              {list.length ? list.map(a => <FavRow key={a.id} a={a} />) : <Text size={13.5} className="px-0.5 py-5 text-ink-faint">{t.emptyStateMsg}</Text>}
            </View>
          </View>
        </>
      )}
    </View>
  );
}
