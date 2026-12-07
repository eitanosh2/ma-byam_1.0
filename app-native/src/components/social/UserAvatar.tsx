import { Image, View } from "react-native";
import { displayNameOf } from "@/lib/format";
import { Text } from "@/components/ui/text";

/** Circle avatar. A private account never shows its picture (unless force, e.g. an approved follower); falls back to the initial. */
export function UserAvatar({ u, size = 40, force, className }: { u: any; size?: number; force?: boolean; className?: string }) {
  const show = (force || !u?.is_private) && u?.avatar_url;
  const initial = (displayNameOf(u) || "?").trim().charAt(0).toUpperCase();
  return (
    <View className={"items-center justify-center overflow-hidden rounded-full bg-accent " + (className || "")} style={{ width: size, height: size }}>
      {show ? <Image source={{ uri: u.avatar_url }} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
        : <Text display weight="700" size={size * 0.42}>{initial}</Text>}
    </View>
  );
}
