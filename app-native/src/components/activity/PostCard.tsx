import { Pressable, View } from "react-native";
import { S, useApp, openDetail, distSuffix } from "@/lib/app";
import { whenText } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { SaveButton } from "./SaveButton";
import { KindLabel } from "./KindLabel";
import { PlateImage } from "./PlateImage";
import { useCol } from "@/lib/home";

/** One post: the picture of the activity, what it is, when and where. */
export function PostCard({ a }: { a: any }) {
  useApp(); const pal = useCol();
  const when = whenText(a, S.lang);
  return (
    <Pressable role="article" onPress={() => openDetail(a.id)}
      className="min-h-[88px] w-full flex-row items-center gap-3 rounded-[22px] border border-border bg-card p-[7px]">
      <PlateImage a={a} className="size-[74px] rounded-2xl" />
      <View className="min-w-0 flex-1 gap-[3px]">
        <KindLabel a={a} />
        <Text display weight="800" size={15} numberOfLines={2} className="text-ink">{a.title}</Text>
        <View className="min-w-0 flex-row items-center gap-[5px]"><Icon name="clock" size={13} color={pal["ink-soft"]} /><Text size={12} numberOfLines={1} className="flex-1 text-ink-soft">{[when.main, when.sub].filter(Boolean).join(" · ")}</Text></View>
        <View className="min-w-0 flex-row items-center gap-[5px]"><Icon name="pin" size={13} color={pal["ink-soft"]} /><Text size={12} numberOfLines={1} className="flex-1 text-ink-soft">{(a.neighborhood || a.location_name || "") + distSuffix(a)}</Text></View>
      </View>
      <SaveButton a={a} variant="post" />
    </Pressable>
  );
}
