import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useApp, openDetail, distSuffix } from "@/lib/app";
import { whenText } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { SaveButton } from "./SaveButton";
import { SendButton } from "./SendButton";
import { FriendsMeta } from "./FriendsMeta";
import { DateStamp } from "./DateStamp";
import { PlateImage } from "./PlateImage";
import { useCol } from "@/lib/home";

/** Large image-led card (plate with date stamp + save, then title and facts). */
export function ActivityCard({ a }: { a: any }) {
  useApp(); const pal = useCol();
  const when = whenText(a, S.lang);
  return (
    <Pressable trackFrom="ActivityCard" role="article" trackAs="activity_card" onPress={() => openDetail(a.id)} className="w-full overflow-hidden rounded-[22px] border border-border bg-card">
      <View className="h-40"><PlateImage a={a} style={{ flex: 1 }} /><DateStamp a={a} /><SaveButton a={a} variant="plate" /><SendButton a={a} variant="plate" /></View>
      <View className="gap-1.5 p-3.5">
        <Text display weight="800" size={17} className="text-ink">{a.title}</Text>
        <View className="flex-row items-center gap-1.5"><Icon name="calendar" size={14} color={pal["ink-soft"]} /><Text size={12.5} className="text-ink-soft">{when.main}</Text></View>
        <View className="flex-row items-center gap-1.5"><Icon name="pin" size={14} color={pal["ink-soft"]} /><Text size={12.5} className="text-ink-soft">{(a.neighborhood || a.location_name || "") + distSuffix(a)}</Text></View>
        <FriendsMeta id={a.id} />
      </View>
    </Pressable>
  );
}
