import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, loadActivities, notify } from "@/lib/app";
import { Text } from "@/components/ui/text";
import { EmptyState, Scene } from "@/components/ui/empty-state";
import { Dots } from "@/components/ui/motion";

/** One card for nothing to show at all: loading, server unreachable, or nothing published. */
export function DataNotice() {
  const t = useT();
  if (S.activitiesStatus === "loading") return <View className="items-center gap-3 py-8"><Scene name="loading" height={110} /><Dots /><Text size={14} className="text-center text-ink-soft">{t.activitiesLoading}</Text></View>;
  const empty = S.activitiesStatus === "empty";
  return (
    <View className="items-center gap-3 rounded-[22px] border border-border bg-card px-[22px] py-6">
      <Scene name={empty ? "noResults" : "serverDown"} height={100} />
      <Text display weight="800" size={20} className="text-center text-ink">{empty ? t.activitiesEmptyTitle : t.activitiesUnavailableTitle}</Text>
      <Text size={14.5} className="text-center text-ink-soft">{empty ? t.activitiesEmptyBody : t.activitiesUnavailableBody}</Text>
      {!empty && (
        <Pressable trackFrom="DataNotice" accessibilityRole="button" className="mt-1 min-h-[46px] justify-center rounded-md bg-primary px-[22px]"
          trackAs="retry" onPress={() => { S.activitiesStatus = "loading"; notify(); loadActivities(); }}>
          <Text display weight="700" size={14.5} className="text-primary-foreground">{t.retryBtn}</Text>
        </Pressable>
      )}
    </View>
  );
}
