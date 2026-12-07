import { Pressable, View } from "react-native";
import { S, useApp, dismissNotice } from "@/lib/app";
import { Text } from "@/components/ui/text";

/** Top notice (black banner, one at a time, tap to dismiss) and the toast. Swap in AchBadge when the Profile port lands. */
export default function NoticeBanner() {
  useApp();
  const n = S.notices[0];
  return (
    <>
      {n && (
        <Pressable onPress={dismissNotice} style={{ position: "absolute", top: 12, start: 12, end: 12, zIndex: 50 }} className="rounded-2xl bg-black px-4 py-3">
          <Text weight="700" className="text-[#FFF4C7]">{n.title}</Text>
          {n.body ? <Text size={13} className="text-[#FFF4C7] opacity-80">{n.body}</Text> : null}
        </Pressable>
      )}
      {S.toastMsg ? <View style={{ position: "absolute", bottom: 96, alignSelf: "center", zIndex: 60 }} className="rounded-full bg-ink px-4 py-2"><Text size={14} className="text-background">{S.toastMsg}</Text></View> : null}
    </>
  );
}
