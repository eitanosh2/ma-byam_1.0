import type { ReactNode } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useApp, openDetail } from "@/lib/app";
import { whenText } from "@/lib/format";
import { useCol } from "@/lib/home";
import { Icon } from "@/components/shared/Svg";
import { PlateImage } from "@/components/activity/PlateImage";
import { KindLabel } from "@/components/activity/KindLabel";
import { Text } from "@/components/ui/text";

/** A small activity card for chats (an activity someone sent): picture, kind, title, when, where. Tapping opens it. */
export function ActivityMini({ a, end }: { a: any; end?: ReactNode }) {
  const S_ = useApp(); const pal = useCol();
  const when = whenText(a, S_.lang);
  return (
    <Pressable trackFrom="ActivityMini" accessibilityRole="button" trackAs="activity_mini" onPress={() => openDetail(a.id)} className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-2.5 active:opacity-80">
      <PlateImage a={a} style={{ width: 64, height: 64, borderRadius: 12 }} />
      <View className="min-w-0 flex-1 gap-0.5">
        <KindLabel a={a} />
        <Text weight="700" numberOfLines={1}>{a.title}</Text>
        <View className="flex-row items-center gap-1"><Icon name="calendar" size={13} color={pal["ink-faint"]} /><Text size={12.5} numberOfLines={1} className="flex-1 text-ink-soft">{when.main}</Text></View>
        <View className="flex-row items-center gap-1"><Icon name="pin" size={13} color={pal["ink-faint"]} /><Text size={12.5} numberOfLines={1} className="flex-1 text-ink-soft">{a.neighborhood || a.location_name || ""}</Text></View>
      </View>
      {end}
    </Pressable>
  );
}
