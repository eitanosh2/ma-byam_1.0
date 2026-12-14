import type { ReactNode } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useT } from "@/lib/app";
import { displayNameOf, bidiIsolate } from "@/lib/format";
import { openProfile } from "@/lib/social";
import { UserAvatar } from "./UserAvatar";
import { usePal } from "./useInk";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { LIFTED, useLift } from "@/components/ui/lifted";
import { cn } from "@/lib/utils";
import { Cascade } from "@/components/ui/motion";

/** Shared user row: avatar (hidden for private accounts), name + lock, @handle, trailing action. */
export function UserRow({ u, action, subline }: { u: any; action?: ReactNode; subline?: string }) {
  const t = useT(); const pal = usePal(); const lift = useLift();
  const hasDisplay = !!(u.display_name && u.display_name.trim());
  const sub = [hasDisplay ? bidiIsolate("@" + u.username) : "", subline].filter(Boolean).join(" · ");
  return (
    <Cascade style={lift}><View className={cn(LIFTED, "flex-row items-center gap-3 p-3")}>
      {/* only the avatar + name open the profile: a button must not contain the action buttons (invalid nesting on web) */}
      <Pressable trackFrom="UserRow" accessibilityRole="button" trackAs="user_profile" onPress={() => openProfile(u.id)} className="min-w-0 flex-1 flex-row items-center gap-3">
      <UserAvatar u={u} size={44} />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-1.5">
          <Text display weight="700" numberOfLines={1} className="shrink">{bidiIsolate(displayNameOf(u))}</Text>
          {u.is_private ? <View accessibilityLabel={t.privateOn}><Icon name="lock" size={16} color={pal["ink-faint"]} /></View> : null}
        </View>
        {sub ? <Text size={13} numberOfLines={1} className="text-ink-soft">{sub}</Text> : null}
      </View>
      </Pressable>
      {action ? <View className="flex-row items-center gap-1.5">{action}</View> : null}
    </View></Cascade>
  );
}
