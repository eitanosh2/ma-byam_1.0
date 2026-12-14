import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useApp, L as getT, distanceText } from "@/lib/app";
import { hasCoords } from "@/lib/format";
import { useColors, catInk } from "@/lib/detail";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import ActivityMap from "@/components/map/ActivityMap";
import { openMapSheet } from "@/components/MapSheet";

/** The small static map on the activity; pressing it opens the full-screen sheet. A transparent layer over it takes the press, so the map itself never pans. */
export function DetailMap({ a }: { a: any }) {
  useApp();
  const t = getT();
  const pal = useColors();
  const loc = S.userLoc;
  if (!hasCoords(a)) return null;
  const d = distanceText(a);
  const pts: [number, number][] = loc ? [[a.lat, a.lng], [loc.lat, loc.lng]] : [[a.lat, a.lng]];
  return (
    <Pressable trackFrom="DetailMap" accessibilityRole="button" accessibilityLabel={t.mapExpandLabel} trackAs="open_map" onPress={() => openMapSheet(a.id)}
      className="overflow-hidden rounded-2xl border border-border">
      <View style={{ height: 150 }} pointerEvents="none">
        <ActivityMap pins={[{ key: a.id, lat: a.lat, lng: a.lng, color: catInk(pal, a.category) }]} userLoc={loc}
          interactive={false} fitPoints={pts} maxZoom={16} padding={30} fitKey={a.id + (loc ? "u" : "")}
          fallback={<View className="flex-1 items-center justify-center bg-secondary"><Text size={13} className="text-ink-soft">{a.location_name}</Text></View>} />
      </View>
      <View className="flex-row items-center gap-2 bg-card px-3.5 py-2.5">
        <Icon name="pin" color={pal.accent} />
        <Text display weight="700" size={13.5}>{d ? t.distAway(d) : t.mapTapForDistance}</Text>
        <Text display weight="700" size={12.5} className="ms-auto text-primary">{t.mapExpand}</Text>
      </View>
    </Pressable>
  );
}
