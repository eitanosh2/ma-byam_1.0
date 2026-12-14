import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useApp, useT, openDetail, distSuffix, activityStatusInfo } from "@/lib/app";
import { whenText, priceCompact, seatsCompact } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { SaveButton } from "./SaveButton";
import { SendButton } from "./SendButton";
import { FriendsMeta } from "./FriendsMeta";
import { PlateImage } from "./PlateImage";
import { useCol } from "@/lib/home";

/** A full-width card for the long list: a wide picture with the heart on it, the facts under it. */
export function ListingCard({ a }: { a: any }) {
  useApp(); const t = useT(); const pal = useCol();
  const when = whenText(a, S.lang);
  const st = activityStatusInfo(a);
  const place = (a.neighborhood || a.location_name || "") + distSuffix(a);
  return (
    <Pressable trackFrom="ListingCard" role="article" trackAs="activity_listing" onPress={() => openDetail(a.id)} className="w-full gap-2.5 active:opacity-90">
      <View className="w-full">
        <PlateImage a={a} className="w-full rounded-2xl" style={{ aspectRatio: 20 / 13 }} />
        <SaveButton a={a} variant="plate" className="end-3 top-3" />
        <SendButton a={a} variant="plate" top={50} end={12} />
      </View>
      <View className="gap-0.5 px-0.5">
        <View className="flex-row items-start justify-between gap-3">
          <Text weight="700" size={15} numberOfLines={2} className="min-w-0 flex-1 text-ink">{a.title}</Text>
          {st.status !== "open" ? <Text weight="700" size={13} style={{ color: pal.danger }}>{st.label}</Text> : null}
        </View>
        <Text size={14} numberOfLines={1} className="text-ink-soft">{[when.main, when.sub].filter(Boolean).join(" · ")}</Text>
        {place ? <Text size={14} numberOfLines={1} className="text-ink-soft">{place}</Text> : null}
        {priceCompact(a, t) ? <Text size={14} numberOfLines={1} className="mt-1 text-ink"><Text weight="700" size={14}>{priceCompact(a, t)}</Text></Text> : null}
        {seatsCompact(a, t) ? <Text size={14} numberOfLines={1} className="text-ink-soft">{seatsCompact(a, t)}</Text> : null}
        <FriendsMeta id={a.id} className="mt-1" />
      </View>
    </Pressable>
  );
}
