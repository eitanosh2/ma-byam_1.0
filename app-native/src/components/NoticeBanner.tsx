import { useEffect } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, L, useApp, dismissNotice } from "@/lib/app";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { AchBadgeKey } from "@/components/achievements/AchBadge";
import { ACH_KEY_INDEX } from "@/lib/app";
import { useCol } from "@/lib/home";
import Celebration from "@/components/Celebration";

/**
 * Top notice (blue banner, gold-edged for an achievement, one at a time from the queue) and the toast.
 * Like the legacy showNotice(), each notice leaves by itself after n.ms (4.4s by default) or on a tap, which also opens what it is about —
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
        // two buttons side by side, not one inside the other: HTML doesn't allow that
        <View style={{ position: "absolute", top: 12 + insets.top, start: 12, end: 12, zIndex: 300, borderWidth: n.achKey ? 2 : 0, borderColor: pal.gold }} className="flex-row items-center rounded-2xl bg-primary">
          <Pressable trackFrom="NoticeBanner" trackAs={n.onPress ? "notice_open" : "notice_dismiss"} noTrack={!n.onPress} accessibilityRole={n.onPress ? "button" : undefined} onPress={() => { dismissNotice(); n.onPress?.(); }}
            className="min-w-0 flex-1 flex-row items-center gap-3 px-4 py-3">
            {n.achKey && ACH_KEY_INDEX[n.achKey] ? <AchBadgeKey k={n.achKey} size={34} /> : null}
            <View className="min-w-0 flex-1">
              <Text weight="700" className="text-primary-foreground">{n.title}</Text>
              {n.body ? <Text size={13} className="text-primary-foreground opacity-90" numberOfLines={2}>{n.body}</Text> : null}
            </View>
          </Pressable>
          {n.onPress ? <Pressable trackFrom="NoticeBanner" trackAs="notice_dismiss" noTrack accessibilityRole="button" accessibilityLabel={L().ntClose} hitSlop={6} onPress={dismissNotice} className="me-2 size-9 items-center justify-center rounded-full active:opacity-70"><Icon name="x" size={15} color={pal["accent-ink"]} strokeWidth={2.4} /></Pressable> : null}
        </View>
      )}
      <Celebration />
      {S.toastMsg ? <View style={{ position: "absolute", bottom: 96 + insets.bottom, alignSelf: "center", zIndex: 300 }} className="rounded-full bg-ink px-4 py-2"><Text size={14} className="text-background">{S.toastMsg}</Text></View> : null}
    </>
  );
}
