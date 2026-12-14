import { Image, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { displayNameOf } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { useCol } from "@/lib/home";
import { personInk } from "@/lib/colors";

/** Overlapping avatar stack. Local to the detail screen so it does not depend on the shared avatar port.
 *  A private account never shows its picture; it falls back to the initial (same gate as everywhere). */
export function UserRowAvatars({ users, onOpen, size = 30 }: { users: any[]; onOpen?: (id: string) => void; size?: number }) {
  const pal = useCol();
  return (
    <View className="flex-row">
      {users.map((u, i) => {
        const show = !u?.is_private && u?.avatar_url;
        const name = displayNameOf(u);
        return (
          <Pressable trackFrom="friends" key={u.id} accessibilityRole={onOpen ? "button" : undefined} accessibilityLabel={onOpen ? name : undefined} trackAs="friend_face" onPress={onOpen ? () => onOpen(u.id) : undefined} disabled={!onOpen}
            style={{ marginStart: i > 0 ? -10 : 0, width: size + 4, height: size + 4, borderRadius: (size + 4) / 2, borderWidth: 2, borderColor: "transparent", backgroundColor: show ? pal["accent-wash"] : personInk(pal, u?.username || u?.id) }}
            className="items-center justify-center overflow-hidden rounded-full">
            {show
              ? <Image source={{ uri: u.avatar_url }} style={{ width: size, height: size, borderRadius: size / 2 }} />
              : <Text display weight="700" size={size * 0.42} style={{ color: pal["accent-ink"] }}>{(name || "?").trim().charAt(0).toUpperCase()}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}
