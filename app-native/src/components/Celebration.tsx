import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useApp, useT, dismissCelebration, achCond, go, ACH_BY_KEY, ACH_KEY_INDEX } from "@/lib/app";
import { pointsOfKey, TIER_POINTS, ONCE_POINTS, SECRET_POINTS } from "@/lib/achDefs";
import { useCol } from "@/lib/home";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { AchBadge } from "@/components/achievements/AchBadge";
import { AchPop, HelloPop } from "@/components/achievements/AchPop";
import { Confetti, RiseIn } from "@/components/ui/motion";
import { Scene } from "@/components/ui/empty-state";
import { tint } from "@/lib/colors";

/**
 * The big-moment sheet: a card that springs up over a dimmed screen. An achievement just earned (badge pops
 * and spins, confetti, its brag line and points), an achievement tapped on a profile (the same pop, its
 * condition and how far the next level is), a new title, the first save and a new crew. Tap anywhere to close.
 */
export default function Celebration() {
  useApp(); const t = useT(); const pal = useCol();
  const c = S.celebrations[0];
  if (!c) return null;
  const earnedHit = c.kind === "achievement" && c.achKey ? ACH_KEY_INDEX[c.achKey] : null;
  const viewDef = c.kind === "achView" && c.achKey ? ACH_BY_KEY[c.achKey] : null;
  const confetti = c.kind !== "achView";
  return (
    <View style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, zIndex: 400, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <Pressable trackFrom="Celebration" accessibilityLabel={t.celebrateOk} trackAs="popup_backdrop" noTrack onPress={dismissCelebration} style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, backgroundColor: "rgba(0,0,0,0.45)" }} />
      {confetti ? <Confetti key={c.title} colors={[pal.accent, pal.gold, pal.forest, pal["cat-stage"], pal["cat-jobs"], pal["cat-sport"]]} height={900} /> : null}
      <RiseIn key={"c" + c.title + (c.achKey || "")} style={{ width: "100%", maxWidth: 360 }}>
        <View accessibilityRole="alert" className="items-center gap-3 rounded-[28px] bg-card px-6 pb-6 pt-6" style={{ borderWidth: 2, borderColor: pal.gold }}>
          {earnedHit ? (
            <>
              <AchPop replay={c.achKey}><AchBadge def={earnedHit.def} tier={earnedHit.tier || 1} size={96} /></AchPop>
              <Text display weight="800" size={24} className="text-center text-ink">{c.title}</Text>
              {c.body ? <Text size={16} weight="600" className="text-center text-ink">{c.body}</Text> : null}
              <Text size={13} className="text-center text-ink-soft">{achCond(earnedHit.def, earnedHit.tier, t)}</Text>
              <PointsPill n={c.points || pointsOfKey(c.achKey!)} plus />
            </>
          ) : c.kind === "welcomeBack" ? (
            <>
              <HelloPop><Scene name="missedYou" height={124} /></HelloPop>
              <Text display weight="800" size={28} className="text-center text-ink">{c.title}</Text>
              {c.body ? <Text size={15} className="text-center text-ink-soft">{c.body}</Text> : null}
              {c.fresh ? <Button trackFrom="Celebration" variant="outline" label={t.missedSeeNew} trackAs="popup_see_new" onPress={() => { dismissCelebration(); go("archive", { mode: "new" }); }} className="mt-2 self-stretch" /> : null}
            </>
          ) : viewDef ? <AchView defKey={viewDef.key} tier={c.tier || 0} other={!!c.other} /> : c.kind === "rank" ? (
            <>
              <AchPop replay={c.title}><Scene name="achievement" height={112} /></AchPop>
              <Text display weight="800" size={26} className="text-center text-ink">{c.title}</Text>
              {c.body ? <Text size={15} className="text-center text-ink-soft">{c.body}</Text> : null}
            </>
          ) : (
            <>
              <Scene name={c.kind === "crew" ? "crewMade" : "firstSave"} height={112} />
              <Text display weight="800" size={26} className="text-center text-ink">{c.title}</Text>
              {c.body ? <Text size={15} className="text-center text-ink-soft">{c.body}</Text> : null}
            </>
          )}
          <Button trackFrom="Celebration" label={c.kind === "welcomeBack" ? t.missedBtn : t.celebrateOk} trackAs="popup_ok" onPress={dismissCelebration} className="mt-2 self-stretch" />
        </View>
      </RiseIn>
    </View>
  );
}

function PointsPill({ n, plus }: { n: number; plus?: boolean }) {
  const t = useT(); const pal = useCol();
  return (
    <View className="rounded-full px-3 py-1" style={{ backgroundColor: tint(pal.gold, 0.16) }}>
      <Text weight="800" size={14} style={{ color: pal.gold }}>{plus ? t.pointsPlus(n) : t.pointsShort(n)}</Text>
    </View>
  );
}

/** A tapped badge: the pop, its name and level, what it takes, and (on your own) the way to the next level. */
function AchView({ defKey, tier, other }: { defKey: string; tier: number; other: boolean }) {
  const t = useT(); const pal = useCol();
  const def = ACH_BY_KEY[defKey];
  const hidden = def.secret && tier === 0;
  const name = hidden ? t.achSecretName : t.achievements[def.key][0];
  const tierName = def.levels && tier ? t.tierNames[tier] : "";
  let points = 0;
  if (def.levels) for (let i = 1; i <= tier; i++) points += TIER_POINTS[i];
  else if (tier) points = def.secret ? SECRET_POINTS : ONCE_POINTS;
  const next = def.levels && tier < 3 ? tier + 1 : 0;
  const have = S.achCounts[def.key] || 0;
  const need = next ? def.levels![next - 1] : 0;
  return (
    <>
      <AchPop replay={defKey + tier}><AchBadge def={def} tier={tier} size={96} /></AchPop>
      <Text display weight="800" size={24} className="text-center text-ink">{tierName ? `${name} · ${tierName}` : name}</Text>
      {tier && !hidden ? <Text size={16} weight="600" className="text-center text-ink">{t.achievements[def.key][2]}</Text> : null}
      <Text size={14} className="text-center text-ink-soft">
        {hidden ? t.achSecretCond : achCond(def, Math.max(tier, 1), t)}
      </Text>
      {def.levels && !other && !hidden ? (
        next ? (
          <View className="items-center gap-1.5 self-stretch">
            <Text size={12} weight="700" className="text-ink-soft">{t.achNextLevel(t.tierNames[next])} · {t.achProgress(Math.min(have, need), need)}</Text>
            <View className="h-2.5 w-48 overflow-hidden rounded-full" style={{ backgroundColor: tint(pal.gold, 0.18) }}>
              <View className="h-full rounded-full" style={{ backgroundColor: pal.gold, width: `${Math.round(Math.min(1, have / need) * 100)}%` }} />
            </View>
          </View>
        ) : <Text size={13} weight="700" style={{ color: pal.gold }}>{t.achAllLevels}</Text>
      ) : null}
      {tier ? <PointsPill n={points} /> : <Text size={13} weight="700" className="text-ink-faint">{t.achLockedHint}</Text>}
    </>
  );
}
