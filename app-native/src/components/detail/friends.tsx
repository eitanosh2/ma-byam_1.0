import { Image, Pressable, View } from "react-native";
import { displayNameOf } from "@/lib/format";
import { Text } from "@/components/ui/text";

/** Overlapping avatar stack. Local to the detail screen so it does not depend on the shared avatar port.
 *  A private account never shows its picture; it falls back to the initial (same gate as everywhere). */
export function UserRowAvatars({ users, onOpen, size = 30 }: { users: any[]; onOpen?: (id: string) => void; size?: number }) {
  return (
    <View className="flex-row">
      {users.map((u, i) => {
        const show = !u?.is_private && u?.avatar_url;
        const name = displayNameOf(u);
        return (
          <Pressable key={u.id} accessibilityRole={onOpen ? "button" : undefined} accessibilityLabel={onOpen ? name : undefined} onPress={onOpen ? () => onOpen(u.id) : undefined} disabled={!onOpen}
            style={{ marginStart: i > 0 ? -10 : 0, width: size + 4, height: size + 4, borderRadius: (size + 4) / 2, borderWidth: 2, borderColor: "transparent" }}
            className="items-center justify-center overflow-hidden rounded-full bg-accent">
            {show
              ? <Image source={{ uri: u.avatar_url }} style={{ width: size, height: size, borderRadius: size / 2 }} />
              : <Text display weight="700" size={size * 0.42}>{(name || "?").trim().charAt(0).toUpperCase()}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}
