import { Animated, BackHandler, Platform, View } from "react-native";
import { useEffect, useRef } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useApp, L as getT, isRtl, notify, requestLocation, distanceText, activityById } from "@/lib/app";
import { hasCoords } from "@/lib/format";
import { useColors, catInk, openUrl, googleDirectionsUrl } from "@/lib/detail";
import { Icon } from "@/components/shared/Svg";
import { RoundBtn } from "@/components/detail/parts";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import ActivityMap from "@/components/map/ActivityMap";
import { useSheetPresence } from "@/components/ui/motion";

export const openMapSheet = (id: string | null) => {
  const a = activityById(id);
  if (!a || !hasCoords(a)) return;
  S.mapSheetId = id; notify();
};
export const closeMapSheet = () => { S.mapSheetId = null; notify(); };

/** Full-screen map of one activity: pin, the user's dot, a dashed line between them, and a Google Maps directions link. */
export default function MapSheet() {
  useApp();
  const id = S.mapSheetId;
  const { id: shownId, style: sheetStyle } = useSheetPresence(id);
  const a = activityById(shownId);
  const t = getT();
  const pal = useColors();
  const insets = useSafeAreaInsets();
  const loc = S.userLoc;
  // The map (tiles load late) fades in once the sheet has landed, instead of popping in half drawn.
  const mapFade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    mapFade.setValue(0);
    if (!id) return;
    const timer = setTimeout(() => Animated.timing(mapFade, { toValue: 1, duration: 320, useNativeDriver: Platform.OS !== "web" }).start(), 260);
    return () => clearTimeout(timer);
  }, [id]);

  // Android back / Escape closes the map first and leaves the activity open.
  useEffect(() => {
    if (!id) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { closeMapSheet(); return true; });
    let onKey: any;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { closeMapSheet(); e.stopImmediatePropagation(); } };
      document.addEventListener("keydown", onKey, true);
    }
    return () => { sub.remove(); if (onKey) document.removeEventListener("keydown", onKey, true); };
  }, [id]);

  if (!a) return null;
  const d = distanceText(a);
  const pts: [number, number][] = loc ? [[a.lat, a.lng], [loc.lat, loc.lng]] : [[a.lat, a.lng]];
  const nav = googleDirectionsUrl(a.lat, a.lng);
  const place = [a.location_name, a.neighborhood].filter(Boolean).join(" · ");
  return (
    <Animated.View accessibilityViewIsModal pointerEvents={id ? "auto" : "none"} style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, zIndex: 200, elevation: 200, backgroundColor: pal.bg }, sheetStyle]}>
      <Animated.View style={{ flex: 1, opacity: mapFade }}>
        <ActivityMap pins={[{ key: a.id, lat: a.lat, lng: a.lng, color: catInk(pal, a.category) }]} userLoc={loc} line interactive
          fitPoints={pts} maxZoom={16} padding={60} fitKey={a.id + (loc ? "u" : "")}
          fallback={<View className="flex-1 items-center justify-center gap-2 bg-secondary px-6"><Text className="text-center text-ink-soft">{t.mapLoadFail}</Text><Text weight="700">{place}</Text></View>} />
      </Animated.View>
      <View pointerEvents="box-none" style={{ position: "absolute", top: 12 + insets.top, start: 12, end: 12, flexDirection: "row" }}>
        <RoundBtn trackAs="close" onPress={closeMapSheet} label={t.mapClose}><Icon name={isRtl() ? "chevronBack" : "chevron"} color="#111111" /></RoundBtn>
      </View>
      <View className="gap-2 rounded-t-3xl border-t border-border bg-card px-[18px] pt-4" style={{ paddingBottom: 18 + insets.bottom }}>
        <Text display weight="700" size={12} className="text-ink-faint">{t.categories[a.category] || a.category}</Text>
        <Text display weight="800" size={22}>{a.title}</Text>
        <View className="flex-row items-center gap-1.5"><Icon name="pin" size={16} color={pal["ink-soft"]} /><Text size={13.5} className="flex-1 text-ink-soft">{place}</Text></View>
        {d ? <Text display weight="800" size={20} className="text-primary">{t.distAway(d)}</Text>
          : <Text size={14} className="text-ink-soft">{S.locStatus === "denied" ? t.locDenied : S.locStatus === "asking" ? t.locAsking : t.mapNoDistance}</Text>}
        <View className="mt-1 flex-row flex-wrap justify-end gap-2">
          {!(S.userLoc || S.locStatus === "denied" || S.locStatus === "asking") && <Button trackFrom="MapSheet" variant="ghost" size="sm" label={t.mapShowDistance} trackAs="show_distance" onPress={requestLocation} />}
          <Button trackFrom="MapSheet" size="sm" label={t.mapNavigate} trackAs="navigate" onPress={() => openUrl(nav)} />
        </View>
      </View>
    </Animated.View>
  );
}
