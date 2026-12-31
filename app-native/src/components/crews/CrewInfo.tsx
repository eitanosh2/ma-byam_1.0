import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useT } from "@/lib/app";
import { usePal } from "@/components/social/useInk";
import { Text } from "@/components/ui/text";

/** The "i" beside a crew: how it works, and who sees the chat, only when asked. */
export function CrewInfo() {
  const t = useT(); const pal = usePal();
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-2">
      <Pressable trackFrom="CrewInfo" accessibilityRole="button" accessibilityLabel={t.crInfoLabel} accessibilityState={{ expanded: open }} trackAs="crew_info" onPress={() => setOpen(o => !o)} hitSlop={8}
        className="flex-row items-center gap-2 self-start active:opacity-70">
        <View className="size-6 items-center justify-center rounded-full" style={{ borderWidth: 1.8, borderColor: pal.accent, backgroundColor: open ? pal.accent : "transparent" }}>
          <Text weight="800" size={13} style={{ color: open ? pal["accent-ink"] : pal.accent }}>i</Text>
        </View>
        <Text weight="600" size={13.5} style={{ color: pal.accent }}>{t.crInfoLabel}</Text>
      </Pressable>
      {open ? <View className="gap-1.5 rounded-xl bg-accent p-3"><Text size={13.5}>{t.crInfo}</Text><Text size={13.5}>{t.crCrewPrivate}</Text></View> : null}
    </View>
  );
}
