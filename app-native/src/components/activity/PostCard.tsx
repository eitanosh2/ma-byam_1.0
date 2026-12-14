import { View } from "react-native";
import { Squish } from "@/components/ui/motion";
import { S, useApp, useT, openDetail, distSuffix } from "@/lib/app";
import { whenText, priceCompact, seatsCompact } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { SaveButton } from "./SaveButton";
import { SendButton } from "./SendButton";
import { PlateImage } from "./PlateImage";
import { LIFTED, useLift } from "@/components/ui/lifted";

/** One floating card in a row: a square picture with the heart on it, then title, when, where and price under it. */
export function PostCard({ a, width }: { a: any; width?: number }) {
  useApp(); const t = useT(); const lift = useLift();
  const when = whenText(a, S.lang);
  const place = (a.neighborhood || a.location_name || "") + distSuffix(a);
  return (
    <Squish trackFrom="PostCard" role="article" trackAs="activity_post" onPress={() => openDetail(a.id)} outerStyle={width ? { width } : undefined} style={lift} className={LIFTED}>
      <View className="w-full">
        {/* 15 = the card's 16 minus its 1px edge, so the picture follows the corner */}
        <PlateImage a={a} className="w-full rounded-t-[15px]" style={{ aspectRatio: 1 }} />
        <SaveButton a={a} variant="post" />
        <SendButton a={a} variant="post" />
      </View>
      <View className="gap-px px-2.5 pb-2.5 pt-2">
        <Text weight="700" size={14} numberOfLines={1} className="text-ink">{a.title}</Text>
        <Text size={12.5} numberOfLines={1} className="text-ink-soft">{when.main}</Text>
        {place ? <Text size={12.5} numberOfLines={1} className="text-ink-soft">{place}</Text> : null}
        {priceCompact(a, t) ? <Text weight="700" size={12.5} numberOfLines={1} className="text-ink">{priceCompact(a, t)}</Text> : null}
        {seatsCompact(a, t) ? <Text size={12.5} numberOfLines={1} className="text-ink-soft">{seatsCompact(a, t)}</Text> : null}
      </View>
    </Squish>
  );
}
