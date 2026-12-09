import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useT, notify, pfActivities, pfPlaceList, pfToggle, pfSetRadius, pfClear, pfOrigin, MAP_RADII,
  requestLocation, dismissLocPrompt, showLocPrompt } from "@/lib/app";
import { LANG_DIR } from "@/lib/strings";
import { CATEGORY_COLOR } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { Chip } from "@/components/home/Chip";
import { KIND_KEYS } from "@/components/home/PfBar";
import { useCol } from "@/lib/home";
import { SHADOW } from "@/lib/ui";

function SmallBtn({ label, onPress, quiet, className }: { label: string; onPress: () => void; quiet?: boolean; className?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className={(quiet ? "px-2.5 py-1.5 " : "rounded-md bg-primary px-4 py-[9px] ") + "items-center justify-center " + (className || "")}>
      <Text display weight="700" size={13} className={quiet ? "text-ink underline" : "text-primary-foreground"}>{label}</Text>
    </Pressable>
  );
}

/** Why there is no distance filter yet (or what is wrong with the fix). Reused by the map. */
export function LocNote() {
  const t = useT(); const pal = useCol();
  const st = S.locStatus;
  const text = st === "denied" ? t.locDenied : st === "asking" ? t.locAsking : st === "unavailable" ? t.locUnavailable : t.locNeededForRadius;
  const label = st === "unavailable" ? t.locRetry : st === "idle" || st === "granted" ? t.locAllow : null;
  return (
    <View className="flex-row items-center gap-2.5 rounded-xl bg-secondary px-3 py-2.5">
      <Icon name="pin" size={22} color={pal.accent} /><Text size={13} className="flex-1 text-ink-soft">{text}</Text>
      {label && <SmallBtn label={label} onPress={requestLocation} />}
    </View>
  );
}

function DistSection() {
  const t = useT();
  const pf = S.pf;
  return (
    <View className="gap-2.5">
      {S.userLoc && pf.anchor && (
        <View className="flex-row flex-wrap gap-2">
          <Chip on={pf.originMode === "me"} label={t.mapFromMe} onClick={() => { pf.originMode = "me"; notify(); }} />
          <Chip on={pf.originMode === "anchor"} label={pf.anchor.label} onClick={() => { pf.originMode = "anchor"; notify(); }} />
        </View>
      )}
      {pfOrigin()
        ? <View className="flex-row flex-wrap gap-2">
            <Chip on={pf.radius === null} label={t.chipAll} onClick={() => pfSetRadius(null)} />
            {MAP_RADII.map(r => <Chip key={r} on={pf.radius === r} label={t.mapKm(r)} onClick={() => pfSetRadius(r)} />)}
          </View>
        : <LocNote />}
      {pf.anchor && <SmallBtn quiet label={t.mapClearAddress} className="self-start" onPress={() => { pf.anchor = null; pf.originMode = "me"; notify(); }} />}
    </View>
  );
}

/** The shared filter sheet (interest, type, place, distance), driven by S.filterSheetOpen and S.pf. A bottom sheet in a Modal. */
export default function FilterSheet() {
  const t = useT(); const pal = useCol(); const insets = useSafeAreaInsets();
  const pf = S.pf;
  const close = () => { S.filterSheetOpen = false; notify(); };
  const sec = (title: string, body: React.ReactNode) => (
    <View className="gap-3.5 rounded-3xl bg-card p-5" style={SHADOW.card}><Text display weight="700" size={20} className="text-ink">{title}</Text>{body}</View>
  );
  return (
    <Modal visible={S.filterSheetOpen} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      {/* Modal content lives outside the root view, so the direction is set again here */}
      <View style={{ flex: 1, direction: LANG_DIR[S.lang], justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel={t.mapClose} onPress={close} style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, backgroundColor: "rgba(0,0,0,0.4)" }} />
        <View className="mx-auto w-full max-w-[430px] rounded-t-3xl bg-popover" style={{ maxHeight: "90%" }}>
          <View className="flex-row items-center justify-between px-5 pb-2.5 pt-[18px]">
            <Text display weight="700" size={18} className="text-ink">{t.filterTitle}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t.mapClose} onPress={close} className="size-9 items-center justify-center rounded-full border border-border bg-card">
              <Icon name="x" size={18} color={pal.ink} />
            </Pressable>
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 12, paddingBottom: 16, paddingTop: 4 }}>
            {sec(t.filterInterest, <View className="flex-row flex-wrap gap-2">{Object.keys(t.categories).map(c =>
              <Chip key={c} on={pf.cats.includes(c)} label={t.categories[c]} color={CATEGORY_COLOR[c]} onClick={() => pfToggle("cats", c)} />)}</View>)}
            {sec(t.filterKind, <View className="flex-row flex-wrap gap-2">{Object.keys(KIND_KEYS).map(k =>
              <Chip key={k} on={pf.kinds.includes(k)} label={(t as any).kindTypes[k]} onClick={() => pfToggle("kinds", k)} />)}</View>)}
            {sec(t.filterPlace, <View className="flex-row flex-wrap gap-2">{pfPlaceList().map(p =>
              <Chip key={p} on={pf.places.includes(p)} label={p} onClick={() => pfToggle("places", p)} />)}</View>)}
            {sec(t.filterNear, <DistSection />)}
          </ScrollView>
          <View className="flex-row items-center justify-between gap-4 border-t border-border bg-card px-5 pt-3" style={{ paddingBottom: 16 + insets.bottom }}>
            <SmallBtn quiet label={t.filterClear} onPress={pfClear} />
            <SmallBtn label={t.filterShow(pfActivities().length)} onPress={close} className="!px-6 !py-3.5" />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** The soft prompt of the app itself; the system permission dialog appears only after allow. */
export function LocPrompt() {
  const t = useT(); const pal = useCol();
  if (!showLocPrompt()) return null;
  const asking = S.locStatus === "asking";
  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5" style={SHADOW.card}>
      <View className="size-10 items-center justify-center rounded-full bg-accent"><Icon name="pin" size={20} color={pal.accent} /></View>
      <Text size={13.5} className="flex-1 text-ink-soft">{asking ? t.locAsking : t.locPromptText}</Text>
      {!asking && (
        <View className="items-stretch gap-1">
          <SmallBtn label={t.locAllow} onPress={requestLocation} />
          <SmallBtn quiet label={t.locLater} onPress={dismissLocPrompt} />
        </View>
      )}
    </View>
  );
}
