import { View } from "react-native";
import { Squish } from "@/components/ui/motion";
import { S, useApp, openDetail, activityStatusInfo, distSuffix, useT } from "@/lib/app";
import { whenText, priceCompact } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { SaveButton } from "./SaveButton";
import { SendButton } from "./SendButton";
import { FriendsMeta } from "./FriendsMeta";
import { PlateImage } from "./PlateImage";
import { LIFTED, useLift } from "@/components/ui/lifted";
import { cn } from "@/lib/utils";
import { useCol } from "@/lib/home";

/** One activity as a floating list row: rounded picture, then the facts in grey under a bold title. readOnly hides the save control. */
export function FavRow({ a, readOnly }: { a: any; readOnly?: boolean }) {
  useApp(); const t = useT(); const lift = useLift();
  const pal = useCol();
  const when = whenText(a, S.lang);
  const st = activityStatusInfo(a);
  const place = (a.neighborhood || a.location_name || "") + distSuffix(a);
  return (
    <Squish trackFrom="FavRow" role="article" trackAs="activity_row" onPress={() => openDetail(a.id)} outerStyle={{ width: "100%" }} style={lift} className={cn(LIFTED, "w-full flex-row items-stretch gap-3.5 p-2.5")} scaleTo={0.98}>
      <PlateImage a={a} className="size-[92px] rounded-xl" />
      <View className="min-w-0 flex-1 justify-center gap-0.5">
        {st.status !== "open" ? <Text size={12} weight="700" numberOfLines={1} style={{ color: pal.danger }}>{st.label}</Text> : null}
        <Text weight="700" size={15} numberOfLines={2} className="text-ink">{a.title}</Text>
        <Text size={13} numberOfLines={1} className="text-ink-soft">{when.main}</Text>
        {place ? <Text size={13} numberOfLines={1} className="text-ink-soft">{place}</Text> : null}
        {priceCompact(a, t) ? <Text weight="700" size={13} numberOfLines={1} className="text-ink">{priceCompact(a, t)}</Text> : null}
        <FriendsMeta id={a.id} />
      </View>
      <View className="items-center">
        {!readOnly && <SaveButton a={a} />}
        <SendButton a={a} />
      </View>
    </Squish>
  );
}
