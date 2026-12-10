import { Pressable, View } from "react-native";
import { S, useApp, useT, openDetail, distSuffix } from "@/lib/app";
import { whenText, priceCompact, seatsCompact } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { SaveButton } from "./SaveButton";
import { PlateImage } from "./PlateImage";

/** One card in a row: a square picture with the heart on it, then title, when, where and price under it. */
export function PostCard({ a, width }: { a: any; width?: number }) {
  useApp(); const t = useT();
  const when = whenText(a, S.lang);
  const place = (a.neighborhood || a.location_name || "") + distSuffix(a);
  return (
    <Pressable role="article" onPress={() => openDetail(a.id)} style={width ? { width } : undefined} className="gap-2 active:opacity-90">
      <View className="w-full">
        <PlateImage a={a} className="w-full rounded-2xl" style={{ aspectRatio: 1 }} />
        <SaveButton a={a} variant="post" />
      </View>
      <View className="gap-px px-0.5">
        <Text weight="700" size={14} numberOfLines={1} className="text-ink">{a.title}</Text>
        <Text size={12.5} numberOfLines={1} className="text-ink-soft">{when.main}</Text>
        {place ? <Text size={12.5} numberOfLines={1} className="text-ink-soft">{place}</Text> : null}
        {priceCompact(a, t) ? <Text weight="700" size={12.5} numberOfLines={1} className="text-ink">{priceCompact(a, t)}</Text> : null}
        {seatsCompact(a, t) ? <Text size={12.5} numberOfLines={1} className="text-ink-soft">{seatsCompact(a, t)}</Text> : null}
      </View>
    </Pressable>
  );
}
