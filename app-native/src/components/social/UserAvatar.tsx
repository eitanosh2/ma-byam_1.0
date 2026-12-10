import { Image, View } from "react-native";
import { displayNameOf } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { useCol } from "@/lib/home";
import { personInk } from "@/lib/colors";

/** Circle avatar. A private account never shows its picture (unless force, e.g. an approved follower); falls back to the initial. */
export function UserAvatar({ u, size = 40, force, className }: { u: any; size?: number; force?: boolean; className?: string }) {
  const show = (force || !u?.is_private) && u?.avatar_url;
  const pal = useCol();
  const initial = (displayNameOf(u) || "?").trim().charAt(0).toUpperCase();
  return (
    <View className={"items-center justify-center overflow-hidden rounded-full " + (className || "")}
      style={{ width: size, height: size, backgroundColor: show ? pal["accent-wash"] : personInk(pal, u?.username || u?.id) }}>
      {show ? <Image source={{ uri: u.avatar_url }} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
        : <Text display weight="700" size={size * 0.42} style={{ color: pal["accent-ink"] }}>{initial}</Text>}
    </View>
  );
}
