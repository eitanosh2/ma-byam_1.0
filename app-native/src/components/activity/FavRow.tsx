import { Pressable, View } from "react-native";
import { S, useApp, openDetail, activityStatusInfo, distSuffix } from "@/lib/app";
import { whenText } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { SaveButton } from "./SaveButton";
import { FriendsMeta } from "./FriendsMeta";
import { KindLabel } from "./KindLabel";
import { PlateImage } from "./PlateImage";
import { useCol } from "@/lib/home";

/** One activity as a list row. A Pressable holding a nested save Pressable; opens the detail. readOnly hides the save control. */
export function FavRow({ a, readOnly }: { a: any; readOnly?: boolean }) {
  useApp();
  const pal = useCol();
  const when = whenText(a, S.lang);
  const st = activityStatusInfo(a);
  const statusTone = st.status === "full" || st.status === "cancelled" ? { bg: "rgba(179,38,30,0.15)", fg: pal.danger }
    : st.status === "postponed" ? { bg: "rgba(176,121,8,0.2)", fg: "#8A5F06" } : { bg: pal["chip-bg"], fg: pal["ink-faint"] };
  return (
    <Pressable role="article" onPress={() => openDetail(a.id)}
      className="w-full flex-row items-stretch gap-[13px] rounded-2xl border-[1.5px] border-border bg-card p-[11px]">
      <PlateImage a={a} className="w-[86px] self-stretch rounded-xl" style={{ minHeight: 86 }} />
      <View className="min-w-0 flex-1 justify-center gap-[5px] py-0.5">
        <View className="flex-row flex-wrap items-center gap-2">
          <KindLabel a={a} />
          {st.status !== "open" && <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: statusTone.bg }}><Text size={11} weight="700" style={{ color: statusTone.fg }}>{st.label}</Text></View>}
        </View>
        <Text display weight="700" size={15.5} numberOfLines={2} className="text-ink">{a.title}</Text>
        <View className="min-w-0 flex-row items-center gap-1.5"><Icon name="calendar" size={14} color={pal["ink-faint"]} /><Text size={12.5} weight="600" numberOfLines={1} className="flex-1 text-ink-soft">{when.main}</Text></View>
        <View className="min-w-0 flex-row items-center gap-1.5"><Icon name="pin" size={14} color={pal["ink-faint"]} /><Text size={12.5} weight="600" numberOfLines={1} className="flex-1 text-ink-soft">{(a.neighborhood || a.location_name || "") + distSuffix(a)}</Text></View>
        <FriendsMeta id={a.id} />
      </View>
      {!readOnly && <SaveButton a={a} />}
    </Pressable>
  );
}
