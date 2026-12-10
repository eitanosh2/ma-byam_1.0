import { Pressable, View } from "react-native";
import { useT, go, enterAsGuest } from "@/lib/app";
import { welcomeArtSvg } from "@/art/art";
import { Svg, Icon, useScheme } from "@/components/shared/Svg";
import { PALETTE } from "@/theme";
import { Text } from "@/components/ui/text";
import { PlateBtn, OutlineBtn, Mark } from "@/components/auth/buttons";

/** Airbnb-style sign-in sheet: close at the corner, the mark and the picture centred, one clear primary action,
 *  an "or" rule, then the two alternatives as full-width rows — the guest path carries its own icon so it reads as a button, not a caption. */
export default function WelcomeScreen() {
  const t: any = useT(); const pal: any = PALETTE[useScheme()];
  return (
    <View className="flex-1 items-center">
      <Pressable accessibilityRole="button" accessibilityLabel={t.mapClose} onPress={enterAsGuest} hitSlop={10}
        className="absolute top-1 size-[40px] items-center justify-center rounded-full" style={{ left: 0 }}>
        <Icon name="x" size={24} color={pal.ink} strokeWidth={2} />
      </Pressable>
      <View className="flex-1 items-center justify-center">
        <Mark size={52} />
        <Text display weight="700" size={17} className="mt-2 text-center">{t.welcomeTitle}</Text>
        <View className="mt-5 overflow-hidden rounded-[26px]" style={{ aspectRatio: 5 / 4, width: 168 }}>
          <Svg xml={welcomeArtSvg()} />
        </View>
      </View>
      <View className="w-full max-w-[380px] gap-3 pb-6">
        <PlateBtn label={t.welcomeStart} onPress={() => go("auth", { mode: "signup" })} />
        <View className="flex-row items-center gap-3 py-1">
          <View className="h-px flex-1 bg-border" />
          <Text size={14} weight="600">{t.or}</Text>
          <View className="h-px flex-1 bg-border" />
        </View>
        <OutlineBtn label={t.welcomeLogin} onPress={() => go("auth", { mode: "login" })} />
        <Pressable accessibilityRole="button" accessibilityLabel={t.guestBtn} onPress={enterAsGuest}
          className="h-[52px] w-full flex-row items-center justify-center gap-2.5 rounded-xl border border-border bg-card px-5">
          <View className="size-[30px] items-center justify-center rounded-full" style={{ backgroundColor: pal.primary ? pal.primary + "1F" : "#0077B61F" }}>
            <Icon name="compass" size={19} color={pal.primary || "#0077B6"} strokeWidth={2} />
          </View>
          <Text size={15} weight="700">{t.guestBtn}</Text>
        </Pressable>
      </View>
    </View>
  );
}
