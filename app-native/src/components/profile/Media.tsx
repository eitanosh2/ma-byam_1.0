import { Image, View } from "react-native";
import { BannerArt } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { displayNameOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCol } from "@/lib/home";
import { personInk } from "@/lib/colors";

/** Channel-style banner: the user own picture, else the generated per-user one (the designed default, not a missing asset). */
export function ProfileBanner({ seed, url, className }: { seed: string; url?: string | null; className?: string }) {
  return (
    <View className={cn("aspect-[3/1] w-full overflow-hidden rounded-3xl bg-secondary", className)}>
      {url ? <Image source={{ uri: url }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : <BannerArt seed={seed} style={{ width: "100%", height: "100%" }} />}
    </View>
  );
}

/** Rounded-square avatar with a ring (the legacy look). Falls back to the initial. */
export function ProfileAvatar({ u, size = 96, className }: { u: any; size?: number; className?: string }) {
  const pal = useCol();
  const initial = (displayNameOf(u) || "?").trim().charAt(0).toUpperCase();
  return (
    <View className={cn("items-center justify-center overflow-hidden border-4 border-background", className)}
      style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: u?.avatar_url ? pal["accent-wash"] : personInk(pal, u?.username || u?.id) }}>
      {u?.avatar_url
        ? <Image source={{ uri: u.avatar_url }} style={{ width: "100%", height: "100%" }} />
        : <Text display weight="800" size={size * 0.42} style={{ color: pal["accent-ink"] }}>{initial}</Text>}
    </View>
  );
}
