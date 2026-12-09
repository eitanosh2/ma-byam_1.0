import { Pressable, View } from "react-native";
import { S, useApp, openDetail, activityStatusInfo, distSuffix, useT } from "@/lib/app";
import { whenText, kindLabel, priceCompact } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { SaveButton } from "./SaveButton";
import { FriendsMeta } from "./FriendsMeta";
import { PlateImage } from "./PlateImage";
import { useCol } from "@/lib/home";

/** One activity as a list row: rounded picture, then the facts in grey under a bold title, no box around it. readOnly hides the save control. */
export function FavRow({ a, readOnly }: { a: any; readOnly?: boolean }) {
  useApp(); const t = useT();
  const pal = useCol();
  const when = whenText(a, S.lang);
  const st = activityStatusInfo(a);
  const place = (a.neighborhood || a.location_name || "") + distSuffix(a);
  return (
    <Pressable role="article" onPress={() => openDetail(a.id)} className="w-full flex-row items-stretch gap-3.5 py-1 active:opacity-80">
      <PlateImage a={a} className="size-[92px] rounded-xl" />
      <View className="min-w-0 flex-1 justify-center gap-0.5">
        <Text size={12} weight="600" numberOfLines={1} className="text-ink-soft">
          {kindLabel(a, t)}{st.status !== "open" ? <Text size={12} weight="700" style={{ color: pal.danger }}>{" · " + st.label}</Text> : null}
        </Text>
        <Text weight="700" size={15} numberOfLines={2} className="text-ink">{a.title}</Text>
        <Text size={13} numberOfLines={1} className="text-ink-soft">{when.main}</Text>
        {place ? <Text size={13} numberOfLines={1} className="text-ink-soft">{place}</Text> : null}
        {priceCompact(a, t) ? <Text weight="700" size={13} numberOfLines={1} className="text-ink">{priceCompact(a, t)}</Text> : null}
        <FriendsMeta id={a.id} />
      </View>
      {!readOnly && <SaveButton a={a} />}
    </Pressable>
  );
}
