import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, openAchievement } from "@/lib/app";
import { ACHIEVEMENTS, ACH_CATS, CAT_INK, RANK_STEPS, TOTAL_STEPS, pointsOf, rankOf, stepsEarned, tierOf, type AchDef } from "@/lib/achDefs";
import { useCol } from "@/lib/home";
import { tint } from "@/lib/colors";
import { Text } from "@/components/ui/text";
import { Scene } from "@/components/ui/empty-state";
import { CountUp } from "@/components/ui/motion";
import { AchBadge } from "./AchBadge";
import { Leader } from "./Leader";
import { ACH_GLYPHS } from "@/art/achBadge";
import { SvgXml } from "react-native-svg";

type Earned = { has(k: string): boolean; keys(): IterableIterator<string> };

export const trophy = (c: string) => `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${ACH_GLYPHS.trophy(c, "rgba(0,0,0,0.15)")}</svg>`;

/**
 * The title under a name (2026-12-11): a gold pill with the title and points; on your own profile also a thin
 * bar and how many points the next title is. Titles are the "boomer to GOAT" ladder in the strings.
 */
export function RankPill({ trackAs, earned, own, onPress }: { trackAs?: string; earned: Earned; own?: boolean; onPress?: () => void }) {
  const t = useT(); const pal = useCol();
  const points = pointsOf(earned.keys());
  const r = rankOf(points);
  const pill = (
    <View className="flex-row items-center gap-1.5 rounded-full px-3 py-1" style={{ backgroundColor: tint(pal.gold, 0.16) }}>
      <SvgXml xml={trophy(pal.gold)} width={15} height={15} />
      <Text weight="800" size={14} style={{ color: pal.gold }}>{t.ranks[r.index][0]} · {t.pointsShort(points)}</Text>
    </View>
  );
  return (
    <View className="items-center gap-1.5">
      {onPress ? <Pressable trackFrom="AchUI" accessibilityRole="button" trackAs={trackAs || "rank"} onPress={onPress} className="active:opacity-80">{pill}</Pressable> : pill}
      {own ? (
        <>
          <View className="h-[7px] w-40 overflow-hidden rounded-full" style={{ backgroundColor: tint(pal.gold, 0.18) }}>
            <View className="h-full rounded-full" style={{ backgroundColor: pal.gold, width: `${Math.round(r.frac * 100)}%` }} />
          </View>
          <Text size={12} className="text-ink-soft">{r.next === null ? t.rankTop : t.rankNext(r.toNext, t.ranks[r.index + 1][0])}</Text>
        </>
      ) : null}
    </View>
  );
}

/** Earned achievements on a profile, each at its highest level; a tap opens it in the sheet. */
export function AchShelf({ earned, title, empty, other }: { earned: Earned; title: string; empty: string; other?: boolean }) {
  const t = useT();
  const shown = ACHIEVEMENTS.map(d => ({ d, tier: tierOf(d, earned) })).filter(x => x.tier > 0);
  return (
    <View className="gap-2.5">
      <Text display weight="700" size={17}>{title}</Text>
      {shown.length
        ? <View className="flex-row flex-wrap" style={{ rowGap: 12 }}>{shown.map(({ d, tier }) => (
            <Pressable trackFrom="AchUI" key={d.key} accessibilityRole="button" accessibilityLabel={t.achievements[d.key][0]} trackAs="achievement" onPress={() => openAchievement(d.key, tier, other)}
              className="items-center gap-1 active:opacity-70" style={{ width: "25%" }}>
              <AchBadge def={d} tier={tier} size={40} />
              <Text size={11} weight="600" className="text-center" numberOfLines={2}>{t.achievements[d.key][0]}</Text>
            </Pressable>))}</View>
        : <View className="flex-row items-center gap-3"><Scene name="achievement" height={48} /><Text size={14} className="flex-1 text-ink-soft">{empty}</Text></View>}
    </View>
  );
}

/** The achievements page: the title card with the whole ladder, then every category with its badges. */
export function AchievementsBoard() {
  const t = useT(); const pal = useCol();
  const earned = S.earnedAchievements;
  const points = pointsOf(earned.keys());
  const r = rankOf(points);
  const steps = stepsEarned(earned.keys());
  const cats = ACH_CATS.filter(c => c !== "classic" || ACHIEVEMENTS.some(d => d.cat === c && tierOf(d, earned)));
  return (
    <View className="gap-6">
      <View className="items-center gap-2 rounded-[24px] px-5 py-5" style={{ backgroundColor: tint(pal.gold, 0.1) }}>
        <SvgXml xml={trophy(pal.gold)} width={34} height={34} />
        <Text display weight="800" size={30} className="text-center text-ink">{t.ranks[r.index][0]}</Text>
        <Text size={14} className="text-center text-ink-soft">{t.ranks[r.index][1]}</Text>
        <View className="flex-row items-baseline gap-1.5">
          <CountUp value={points} size={22} weight="800" style={{ color: pal.gold }} />
          <Text size={14} weight="700" style={{ color: pal.gold }}>{t.pointsShort(points).replace(String(points), "").trim()}</Text>
        </View>
        <View className="h-2.5 w-48 overflow-hidden rounded-full" style={{ backgroundColor: tint(pal.gold, 0.2) }}>
          <View className="h-full rounded-full" style={{ backgroundColor: pal.gold, width: `${Math.round(r.frac * 100)}%` }} />
        </View>
        <Text size={12} className="text-center text-ink-soft">{r.next === null ? t.rankTop : t.rankNext(r.toNext, t.ranks[r.index + 1][0])}</Text>
        <Text size={12} weight="700" className="mt-2 text-ink-soft">{t.rankLadder}</Text>
        <View className="flex-row flex-wrap justify-center gap-1.5">
          {RANK_STEPS.map((step, i) => {
            const cur = i === r.index, past = i < r.index;
            return (
              <View key={i} className="flex-row items-center gap-1 rounded-full border px-2.5 py-1"
                style={{ backgroundColor: cur ? pal.gold : "transparent", borderColor: cur || past ? pal.gold : pal.line }}>
                <Text size={12} weight="700" style={{ color: cur ? pal.bg : past ? pal.gold : pal["ink-soft"] }}>{t.ranks[i][0]}</Text>
                <Text size={11} style={{ color: cur ? pal.bg : pal["ink-faint"] }}>{step}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <Leader />
      <Text size={14} weight="700" className="text-center text-ink-soft">{t.achStepsLabel(steps, TOTAL_STEPS)}</Text>

      {cats.map(cat => {
        const defs = ACHIEVEMENTS.filter(d => d.cat === cat && (!d.retired || tierOf(d, earned)));
        const ink = pal[CAT_INK[cat]] || pal.accent;
        return (
          <View key={cat} className="gap-3">
            <View className="flex-row items-center gap-2">
              <View className="size-3 rounded-full" style={{ backgroundColor: ink }} />
              <Text display weight="700" size={19}>{t.achCats[cat]}</Text>
            </View>
            <View className="flex-row flex-wrap" style={{ rowGap: 16 }}>
              {defs.map(d => <BoardBadge key={d.key} d={d} tier={tierOf(d, earned)} />)}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function BoardBadge({ d, tier }: { d: AchDef; tier: number }) {
  const t = useT(); const pal = useCol();
  const hidden = d.secret && !tier;
  const name = hidden ? t.achSecretName : t.achievements[d.key][0];
  return (
    <Pressable trackFrom="AchUI" accessibilityRole="button" accessibilityLabel={name} trackAs="achievement" onPress={() => openAchievement(d.key, tier)}
      className="items-center gap-1 px-1 active:opacity-70" style={{ width: "25%" }}>
      <AchBadge def={d} tier={tier} size={50} />
      <Text size={11} weight="700" numberOfLines={2} className="text-center" style={{ color: tier ? pal.ink : pal["ink-faint"] }}>{name}</Text>
      {d.levels ? (
        <View className="flex-row gap-1">
          {[1, 2, 3].map(i => <View key={i} className="size-1.5 rounded-full" style={{ backgroundColor: i <= tier ? ["", "#C98A4B", "#A7B2BD", "#E2B43A"][i] : pal.line }} />)}
        </View>
      ) : null}
    </Pressable>
  );
}
