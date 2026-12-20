import { useEffect } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useApp, dismissNotice } from "@/lib/app";
import { Text } from "@/components/ui/text";
import { AchBadgeKey } from "@/components/achievements/AchBadge";
import { ACH_KEY_INDEX } from "@/lib/app";
import { useCol } from "@/lib/home";
import Celebration from "@/components/Celebration";

/**
 * Top notice (blue banner, gold-edged for an achievement, one at a time from the queue) and the toast.
 * Like the legacy showNotice(), each notice leaves by itself after n.ms (4.4s by default) or on a tap —
 * without the timer a notice stayed on top and covered the buttons under it.
 */
export default function NoticeBanner() {
  useApp();
  const insets = useSafeAreaInsets(); const pal = useCol();
  const n = S.notices[0];
  useEffect(() => {
    if (!n) return;
    const timer = setTimeout(() => { if (S.notices[0] === n) dismissNotice(); }, n.ms || 4400);
    return () => clearTimeout(timer);
  }, [n]);
  return (
    <>
      {n && (
        <Pressable trackFrom="NoticeBanner" trackAs="notice_dismiss" noTrack onPress={dismissNotice} style={{ position: "absolute", top: 12 + insets.top, start: 12, end: 12, zIndex: 300, borderWidth: n.achKey ? 2 : 0, borderColor: pal.gold }} className="flex-row items-center gap-3 rounded-2xl bg-primary px-4 py-3">
          {n.achKey && ACH_KEY_INDEX[n.achKey] ? <AchBadgeKey k={n.achKey} size={34} /> : null}
          <View className="flex-1">
            <Text weight="700" className="text-primary-foreground">{n.title}</Text>
            {n.body ? <Text size={13} className="text-primary-foreground opacity-90">{n.body}</Text> : null}
          </View>
        </Pressable>
      )}
      <Celebration />
      {S.toastMsg ? <View style={{ position: "absolute", bottom: 96 + insets.bottom, alignSelf: "center", zIndex: 300 }} className="rounded-full bg-ink px-4 py-2"><Text size={14} className="text-background">{S.toastMsg}</Text></View> : null}
    </>
  );
}
