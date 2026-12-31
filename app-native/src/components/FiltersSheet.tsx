import { Modal, ScrollView, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useT, notify, logUserEvent, pfToggle, pfSetPrice, pfSetRadius, pfClear, requestLocation } from "@/lib/app";
import { LANG_DIR } from "@/lib/strings";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { Chip } from "@/components/home/Chip";
import { DayCircles } from "@/components/FilterSheet";
import { archiveList } from "@/screens/Archive";
import { useCol } from "@/lib/home";
import { presentCategories, presentKinds } from "@/lib/present";

const BINS = 24;
const priceOf = (a: any): number | null => (a.price == null || a.price === "" || isNaN(Number(a.price)) ? null : Number(a.price));

/** Where the price scale ends: the 90th percentile rounded up to 50, so one expensive course does not flatten every bar. */
function priceCap(prices: number[]) {
  if (!prices.length) return 400;
  const s = [...prices].sort((a, b) => a - b);
  const p90 = s[Math.floor(s.length * 0.9)] || s[s.length - 1];
  return Math.max(100, Math.ceil(p90 / 50) * 50);
}

function Section({ title, children, first }: { title: string; children: React.ReactNode; first?: boolean }) {
  return (
    <View className={"gap-3.5 py-6" + (first ? "" : " border-t border-border")}>
      <Text display weight="700" size={19} className="text-ink">{title}</Text>
      {children}
    </View>
  );
}

/** A big square choice with an icon, like Airbnb's "recommended for you" filters. */
function Tile({ trackAs, icon, label, on, onPress }: { trackAs?: string; icon: string; label: string; on: boolean; onPress: () => void }) {
  const pal = useCol();
  return (
    <Pressable trackFrom="FiltersSheet" accessibilityRole="button" accessibilityState={{ selected: on }} trackAs={trackAs} onPress={onPress}
      className="flex-1 items-center gap-2.5 rounded-2xl bg-card px-2 pb-3 pt-4 active:opacity-80"
      style={{ borderWidth: on ? 2 : 1, borderColor: on ? pal.ink : pal.line }}>
      <Icon name={icon} size={34} color={on ? pal.accent : pal.ink} strokeWidth={1.8} />
      <Text weight="700" size={13} className="text-center text-ink">{label}</Text>
    </Pressable>
  );
}

/** Segmented control: one row of equal cells, the chosen one outlined. */
function Segmented({ trackAs, options, value, onChange }: { trackAs?: string; options: [string, string][]; value: string; onChange: (v: string) => void }) {
  const pal = useCol();
  return (
    <View className="flex-row overflow-hidden rounded-2xl border border-border bg-card p-1">
      {options.map(([v, label]) => (
        <Pressable trackFrom="FiltersSheet" key={v} accessibilityRole="radio" accessibilityState={{ checked: v === value }} trackAs={trackAs ? trackAs + "_" + v : undefined} onPress={() => onChange(v)}
          className="flex-1 items-center justify-center rounded-xl py-3" style={v === value ? { borderWidth: 2, borderColor: pal.ink } : undefined}>
          <Text weight={v === value ? "700" : "600"} size={13.5} className="text-ink">{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** The price histogram: one bar per price band; tapping a bar sets the maximum to its top. Bars above the maximum fade. */
function PriceHistogram() {
  const t = useT(); const pal = useCol();
  const pf = S.pf;
  const prices = S.activities.map(priceOf).filter((p): p is number => p != null);
  const cap = priceCap(prices);
  const step = cap / BINS;
  const counts = new Array(BINS).fill(0);
  prices.forEach(p => { counts[Math.min(BINS - 1, Math.floor(p / step))]++; });
  const top = Math.max(1, ...counts);
  const max = pf.free ? 0 : pf.priceMax;
  const pick = (i: number) => {
    const v = Math.round(((i + 1) * step) / 10) * 10;
    pfSetPrice(false, i === BINS - 1 || v >= cap ? null : v);
  };
  return (
    <View className="gap-4">
      <View className="h-[84px] flex-row items-end gap-[3px]">
        {counts.map((c, i) => {
          const on = max == null || (i + 1) * step <= max + 0.001 || (max === 0 && i === 0);
          return (
            <Pressable trackFrom="FiltersSheet" key={i} accessibilityLabel={t.priceUpTo(Math.round(((i + 1) * step) / 10) * 10)} trackAs="price_bar" noTrack onPress={() => pick(i)} className="flex-1 justify-end" style={{ height: "100%" }}>
              <View style={{ height: `${Math.max(6, (c / top) * 100)}%`, backgroundColor: on ? pal.accent : pal.line, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row items-center justify-between gap-3">
        <View className="items-center gap-1">
          <Text size={12} className="text-ink-soft">{t.priceMinLabel}</Text>
          <View className="min-w-[96px] items-center rounded-full border border-border px-4 py-2.5"><Text weight="700" size={14} className="text-ink">₪0</Text></View>
        </View>
        <View className="items-center gap-1">
          <Text size={12} className="text-ink-soft">{t.priceMaxLabel}</Text>
          <View className="min-w-[96px] items-center rounded-full border border-border px-4 py-2.5">
            <Text weight="700" size={14} className="text-ink">{pf.free ? "₪0" : pf.priceMax != null ? `₪${pf.priceMax}` : t.priceAndUp(cap)}</Text>
          </View>
        </View>
      </View>
      <Text size={12} className="text-ink-soft">{t.priceNote}</Text>
    </View>
  );
}

/** "Filters" on a results page, full screen like Airbnb's: recommended, type, price, days, interest; show N at the bottom. */
export default function FiltersSheet() {
  const t = useT(); const pal = useCol(); const insets = useSafeAreaInsets();
  if (!S.filtersOpen) return null;
  const pf = S.pf;
  const close = () => { S.filtersOpen = false; notify(); };
  const weekend = pf.days.length === 2 && pf.days.includes(5) && pf.days.includes(6);
  const n = archiveList(S.params.mode || "all", (S.params.q || "").trim()).length;
  const kind = pf.kinds.length === 1 ? pf.kinds[0] : "all";
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={close} statusBarTranslucent>
      <View className="flex-1 bg-background" style={{ direction: LANG_DIR[S.lang], paddingTop: insets.top }}>
        <View className="mx-auto w-full flex-1">
          <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
            <Pressable trackFrom="FiltersSheet" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="close" onPress={close} className="size-10 items-center justify-center rounded-full">
              <Icon name="x" size={20} color={pal.ink} strokeWidth={2.3} />
            </Pressable>
            <Text display weight="700" size={16} className="text-ink">{t.filtersTitle}</Text>
            <View className="size-10" />
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
            <Section first title={t.recForYou}>
              <View className="flex-row gap-2.5">
                <Tile icon="coin" label={t.priceFree} on={pf.free} trackAs="free" onPress={() => pfSetPrice(!pf.free, null)} />
                <Tile icon="locate" label={t.sxNearMe} on={pf.radius != null} trackAs="near_me" onPress={() => {
                  if (pf.radius != null) { pfSetRadius(null); return; }
                  pf.places = []; pf.originMode = "me";
                  if (S.locStatus !== "granted") requestLocation();
                  pfSetRadius(5);
                }} />
                <Tile icon="calendar" label={t.sxWeekend} on={weekend} trackAs="weekend" onPress={() => { pf.days = weekend ? [] : [5, 6]; logUserEvent("filter"); notify(); }} />
              </View>
            </Section>
            <Section title={t.secType}>
              <Segmented trackAs="type" value={kind} onChange={v => { pf.kinds = v === "all" ? [] : [v]; logUserEvent("filter"); notify(); }}
                options={([["all", t.typeAll], ["club", t.kindClub], ["event", t.kindEvent], ["activity", t.kindActivity]] as [string, string][]).filter(([k]) => k === "all" || presentKinds([k]).length > 0)} />
            </Section>
            <Section title={t.secPrice}><PriceHistogram /></Section>
            <Section title={t.secDays}><DayCircles /></Section>
            <Section title={t.secInterest}>
              <View className="flex-row flex-wrap gap-2">{presentCategories(Object.keys(t.categories)).map(c =>
                <Chip grid key={c} cat={c} on={pf.cats.includes(c)} label={t.categories[c]} trackAs="category" onClick={() => pfToggle("cats", c)} />)}</View>
            </Section>
          </ScrollView>
          <View className="flex-row items-center justify-between gap-4 border-t border-border bg-background px-5 pt-3" style={{ paddingBottom: 14 + insets.bottom }}>
            <Pressable trackFrom="FiltersSheet" accessibilityRole="button" trackAs="clear" onPress={pfClear} className="px-1 py-2">
              <Text display weight="700" size={15} className="text-ink underline">{t.sxClearAll}</Text>
            </Pressable>
            <Pressable trackFrom="FiltersSheet" accessibilityRole="button" trackAs="show_results" onPress={close} className="rounded-xl bg-primary px-6 py-3.5 active:opacity-90">
              <Text display weight="700" size={15} className="text-primary-foreground">{t.showN(n)}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
