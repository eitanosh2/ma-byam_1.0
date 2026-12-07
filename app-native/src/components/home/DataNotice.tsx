import { Pressable, View } from "react-native";
import { S, useT, loadActivities, notify } from "@/lib/app";
import { Text } from "@/components/ui/text";

/** One card for nothing to show at all: loading, server unreachable, or nothing published. */
export function DataNotice() {
  const t = useT();
  if (S.activitiesStatus === "loading") return <Text size={14} className="py-10 text-center text-ink-faint">{t.activitiesLoading}</Text>;
  const empty = S.activitiesStatus === "empty";
  return (
    <View className="items-start gap-3 rounded-[22px] border-[1.5px] border-border bg-card px-[22px] py-6">
      <Text display weight="800" size={17} className="text-ink">{empty ? t.activitiesEmptyTitle : t.activitiesUnavailableTitle}</Text>
      <Text size={14.5} className="text-ink-soft">{empty ? t.activitiesEmptyBody : t.activitiesUnavailableBody}</Text>
      {!empty && (
        <Pressable accessibilityRole="button" className="mt-1 min-h-[46px] justify-center rounded-2xl bg-ink px-[22px]"
          onPress={() => { S.activitiesStatus = "loading"; notify(); loadActivities(); }}>
          <Text display weight="700" size={14.5} className="text-background">{t.retryBtn}</Text>
        </Pressable>
      )}
    </View>
  );
}
