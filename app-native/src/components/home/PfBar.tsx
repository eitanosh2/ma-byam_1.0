import { Pressable, View } from "react-native";
import { S, useT, notify, pfActive, pfToggle, go, isRtl } from "@/lib/app";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { useCol } from "@/lib/home";

export const KIND_KEYS: Record<string, string> = { club: "kindClub", event: "kindEvent", activity: "kindActivity" };

/** Filter button with the active-count badge (Home and Archive). */
export function FilterButton() {
  const t = useT(); const pal = useCol();
  const n = pfActive();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t.filterBtn} accessibilityState={{ selected: n > 0 }}
      onPress={() => { S.filterSheetOpen = true; notify(); }}
      className="w-[54px] items-center justify-center rounded-2xl border-[1.5px] bg-card" style={{ borderColor: n ? pal.accent : pal.line }}>
      <Icon name="filter" size={22} color={n ? pal.accent : pal.ink} />
      {n > 0 && (
        <View className="absolute -top-1.5 h-5 min-w-5 items-center justify-center rounded-full bg-primary px-[5px]" style={{ start: -6 }}>
          <Text display weight="800" size={11} className="text-primary-foreground">{n}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Row of the active filters; tap one to drop it. */
export function PfTags() {
  const t = useT(); const pal = useCol();
  const pf = S.pf;
  const tags: [string, () => void][] = [];
  pf.cats.forEach(c => tags.push([t.categories[c] || c, () => pfToggle("cats", c)]));
  pf.kinds.forEach(k => tags.push([t[KIND_KEYS[k]], () => pfToggle("kinds", k)]));
  pf.places.forEach(p => tags.push([p, () => pfToggle("places", p)]));
  if (pf.radius != null) tags.push([`${t.mapKm(pf.radius)} · ${pf.originMode === "anchor" && pf.anchor ? pf.anchor.label : t.mapFromMe}`, () => { pf.radius = null; notify(); }]);
  if (!tags.length) return null;
  const clear = () => { pf.cats = []; pf.kinds = []; pf.places = []; pf.radius = null; notify(); };
  return (
    <View className="flex-row flex-wrap gap-2">
      {tags.map(([label, rm], i) => (
        <Pressable key={i} accessibilityRole="button" onPress={rm} className="flex-row items-center gap-1.5 rounded-full border-[1.5px] py-1.5 pe-2 ps-3" style={{ borderColor: pal.accent }}>
          <Text display weight="700" size={12.5} style={{ color: pal.accent }}>{label}</Text><Icon name="x" size={14} color={pal.accent} />
        </Pressable>
      ))}
      {tags.length > 1 && (
        <Pressable accessibilityRole="button" onPress={clear} className="rounded-full border-[1.5px] border-input px-3 py-1.5">
          <Text display weight="700" size={12.5} className="text-ink-soft">{t.filterClear}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function MapButton() {
  const t = useT(); const pal = useCol();
  return (
    <Pressable accessibilityRole="button" onPress={() => go("map")} className="w-full flex-row items-center gap-3 rounded-2xl border-[1.5px] border-border bg-card px-4 py-3">
      <Icon name="map" size={28} color={pal.accent} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text display weight="800" size={15} className="text-ink">{t.homeMapBtn}</Text>
        <Text size={12.5} className="text-ink-faint">{t.homeMapSub}</Text>
      </View>
      <Icon name={isRtl() ? "chevron" : "chevronBack"} size={18} color={pal["ink-faint"]} />
    </Pressable>
  );
}
