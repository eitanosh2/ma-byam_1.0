import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useT, notify, pfActive, pfToggle, pfSetPrice, pfClear, go } from "@/lib/app";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { useCol } from "@/lib/home";
import { SHADOW } from "@/lib/ui";
import { HELP_BAR_H } from "@/components/help/HelpSheet";

export const KIND_KEYS: Record<string, string> = Object.fromEntries(["club", "course", "workshop", "lecture", "event", "show", "camp", "tour", "competition", "other", "job", "volunteer"].map(k => [k, k]));

/** Round filter button beside the search pill, with the active-count badge (Home and Archive). */
export function FilterButton() {
  const t = useT(); const pal = useCol();
  const n = pfActive();
  return (
    <Pressable trackFrom="PfBar" accessibilityRole="button" accessibilityLabel={t.filterBtn} accessibilityState={{ selected: n > 0 }}
      trackAs="search" onPress={() => { S.filterSheetOpen = true; notify(); }}
      className="size-[50px] items-center justify-center rounded-full border bg-card" style={[SHADOW.card, { borderColor: n ? pal.ink : pal.field }]}>
      <Icon name="filter" size={20} color={pal.ink} />
      {n > 0 && (
        <View className="absolute -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-primary px-[5px]" style={{ end: -4 }}>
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
  pf.kinds.forEach(k => tags.push([(t as any).kindTypes[k], () => pfToggle("kinds", k)]));
  pf.places.forEach(p => tags.push([p, () => pfToggle("places", p)]));
  if (pf.radius != null) tags.push([`${t.mapKm(pf.radius)} · ${pf.originMode === "anchor" && pf.anchor ? pf.anchor.label : t.mapFromMe}`, () => { pf.radius = null; notify(); }]);
  if (pf.days.length) tags.push([[...pf.days].sort().map(d => t.dayShort[d]).join(" "), () => { pf.days = []; notify(); }]);
  if (pf.free) tags.push([t.priceFree, () => pfSetPrice(false, pf.priceMax)]);
  else if (pf.priceMax != null) tags.push([t.priceUpTo(pf.priceMax), () => pfSetPrice(false, null)]);
  if (!tags.length) return null;
  const clear = () => pfClear();
  return (
    <View className="flex-row flex-wrap gap-2">
      {tags.map(([label, rm], i) => (
        <Pressable trackFrom="PfBar" key={i} accessibilityRole="button" trackAs="filter_remove" onPress={rm} className="flex-row items-center gap-1.5 rounded-full bg-accent py-1.5 pe-2 ps-3">
          <Text weight="700" size={12.5} style={{ color: pal.accent }}>{label}</Text><Icon name="x" size={14} color={pal.accent} />
        </Pressable>
      ))}
      {tags.length > 1 && (
        <Pressable trackFrom="PfBar" accessibilityRole="button" trackAs="filters_clear" onPress={clear} className="px-2 py-1.5">
          <Text weight="700" size={12.5} className="text-ink underline">{t.filterClear}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** The floating map button over Home's list: a dark pill just above the bottom bar. */
export function MapFab() {
  const t = useT(); const pal = useCol(); const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", start: 0, end: 0, bottom: 78 + HELP_BAR_H + insets.bottom, alignItems: "center" }}>
      <Pressable trackFrom="PfBar" accessibilityRole="button" accessibilityLabel={t.homeMapBtn} trackAs="map" onPress={() => go("map")}
        className="flex-row items-center gap-2 rounded-full px-5 py-3.5 active:scale-95" style={[SHADOW.float, { backgroundColor: pal.accent }]}>
        <Text weight="700" size={14} style={{ color: pal["accent-ink"] }}>{t.mapTab}</Text>
        <Icon name="map" size={18} color={pal["accent-ink"]} />
      </Pressable>
    </View>
  );
}

/** The map as a row (kept for screens that link to it inline). */
export function MapButton() {
  const t = useT(); const pal = useCol();
  return (
    <Pressable trackFrom="PfBar" accessibilityRole="button" trackAs="map" onPress={() => go("map")} className="w-full flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <Icon name="map" size={26} color={pal.accent} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="700" size={15} className="text-ink">{t.homeMapBtn}</Text>
        <Text size={12.5} className="text-ink-soft">{t.homeMapSub}</Text>
      </View>
    </Pressable>
  );
}
