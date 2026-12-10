import { Image, View } from "react-native";
import { displayNameOf } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { useCol } from "@/lib/home";
import { personInk } from "@/lib/colors";

/** Rounded-square avatar like the web app. A private account never shows its picture unless force is set. */
export function MiniAvatar({ u, size = 19, force, ring }: { u: any; size?: number; force?: boolean; ring?: boolean }) {
  const show = (force || !u?.is_private) && u?.avatar_url;
  const pal = useCol();
  const initial = (displayNameOf(u) || "?").trim().charAt(0).toUpperCase();
  return (
    <View className={ring ? "border border-card" : undefined} style={{ width: size, height: size, borderRadius: size * 0.36, overflow: "hidden", alignItems: "center", justifyContent: "center",
      backgroundColor: show ? pal["accent-wash"] : personInk(pal, u?.username || u?.id) }}>
      {show ? <Image source={{ uri: u.avatar_url }} style={{ width: size, height: size }} /> : <Text display weight="700" size={size * 0.42} style={{ color: pal["accent-ink"] }}>{initial}</Text>}
    </View>
  );
}
