import { GROUP_EMOJI } from "@/components/ui/emoji";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useT, go, notify, recommendedActivities, weekActivities, newestActivities, pfActivities,
  TYPE_GROUPS, typeGroupOf, POSTS_MAX, isRtl, S } from "@/lib/app";
import { activityTimestamp, bidiIsolate, displayNameOf } from "@/lib/format";
import { NotifBell } from "@/components/NotifBell";
import { ScreenTitle, SectionTitle } from "@/components/ui/headings";
import { Cascade } from "@/components/ui/motion";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { PfTags } from "@/components/home/PfBar";
import { DataNotice } from "@/components/home/DataNotice";
import { PostCarousel } from "@/components/home/PostCarousel";
import { useCol } from "@/lib/home";
import { Chip, ChipRow } from "@/components/home/Chip";
import { SHADOW } from "@/lib/ui";
import { InviteCard, SignupAsk } from "@/components/home/HomeExtras";

const ROW_MAX = 10;

/** A row: the title at the start, a round arrow at the end that opens the whole list. */
function Section({ title, mode, children }: { title: string; mode: string; children: React.ReactNode }) {
  const t = useT(); const pal = useCol();
  return (
    <Cascade style={{ width: "100%", gap: 12 }}>
      <View className="flex-row items-center justify-between">
        <SectionTitle numberOfLines={1} className="min-w-0 flex-shrink">{title}</SectionTitle>
        <Pressable trackFrom="Home" accessibilityRole="button" accessibilityLabel={`${t.seeAll}: ${title}`} trackAs={"see_all_" + mode.replace(/\W+/g, "_")} onPress={() => go("archive", { mode })} hitSlop={8}
          className="size-9 items-center justify-center rounded-full bg-accent active:opacity-70">
          <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal.accent} strokeWidth={2.4} />
        </Pressable>
      </View>
      {children}
    </Cascade>
  );
}

/** The big round pill that opens the full-screen search. */
function SearchPill() {
  const t = useT(); const pal = useCol();
  return (
    <Pressable trackFrom="Home" accessibilityRole="search" accessibilityLabel={t.searchStart} trackAs="search" onPress={() => { S.filterSheetOpen = true; notify(); }}
      className="min-h-[60px] w-full flex-row items-center justify-center gap-2.5 rounded-full border border-border bg-card active:opacity-90"
      style={SHADOW.pill}>
      <Icon name="search" size={19} color={pal.ink} strokeWidth={2.4} />
      <Text display weight="700" size={16} className="text-ink">{t.searchStart}</Text>
    </Pressable>
  );
}

/** Every type as a quiet chip row under the search; each one, "all" included, opens its own page to browse and filter. ("Other" is folded into "all".) */
function BrowseChips() {
  const t = useT();
  return (
    <ChipRow label={t.browseTitle}>
      <Chip on icon="sparkle" label={t.groupAll} trackAs="type_all" onClick={() => go("archive", { mode: "group:all" })} />
      {TYPE_GROUPS.filter(g => g.key !== "other" && S.activities.some(a => typeGroupOf(a) === g.key)).map(g => <Chip key={g.key} on={false} emoji={GROUP_EMOJI[g.key]} label={t.groupTitle[g.key]} trackAs={"type_" + g.key} onClick={() => go("archive", { mode: "group:" + g.key })} />)}
    </ChipRow>
  );
}

/** Home: the search pill, type chips, then rows that scroll sideways: recommended, this week, new, and one row per type. */
export default function Home() {
  const t = useT();
  const noData = S.activitiesStatus !== "ready";

  const byGroup: Record<string, any[]> = {};
  if (!noData) pfActivities().forEach(a => { const k = typeGroupOf(a); (byGroup[k] ||= []).push(a); });
  const groups = TYPE_GROUPS.filter(g => g.key !== "other" && byGroup[g.key]?.length);
  const everything = noData ? [] : [...pfActivities()].sort((a, b) => activityTimestamp(a) - activityTimestamp(b));

  return (
    <View className="gap-7 pb-16">
      <View className="gap-3.5">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1"><ScreenTitle sub={t.homeHelloSub}>{t.homeHello(S.currentUserId && S.userProfile ? bidiIsolate(displayNameOf(S.userProfile)) : undefined)}</ScreenTitle></View>
          <NotifBell />
        </View>
        <SignupAsk />
        <SearchPill />
        {!noData && <BrowseChips />}
        <PfTags />
      </View>

      {noData ? <DataNotice /> : (
        <>
          <Section title={t.recommendedSectionTitle} mode="all"><PostCarousel list={recommendedActivities().slice(0, POSTS_MAX)} /></Section>
          <InviteCard />
          <Section title={t.weekSectionTitle} mode="week"><PostCarousel list={weekActivities().slice(0, POSTS_MAX)} /></Section>
          <Section title={t.newSectionTitle} mode="new"><PostCarousel list={newestActivities().slice(0, POSTS_MAX)} /></Section>
          {groups.map(g => (
            <Section key={g.key} title={t.groupTitle[g.key]} mode={"group:" + g.key}>
              <PostCarousel list={byGroup[g.key].slice(0, ROW_MAX)} />
            </Section>
          ))}
          {everything.length > 0 && (
            <Section title={t.groupAll} mode="group:all"><PostCarousel list={everything.slice(0, ROW_MAX)} /></Section>
          )}
        </>
      )}
    </View>
  );
}
