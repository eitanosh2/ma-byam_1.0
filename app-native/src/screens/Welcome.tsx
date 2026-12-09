import { Pressable, View } from "react-native";
import { useT, go, enterAsGuest } from "@/lib/app";
import { welcomeArtSvg } from "@/art/art";
import { Svg, Icon, useScheme } from "@/components/shared/Svg";
import { PALETTE } from "@/theme";
import { Text } from "@/components/ui/text";
import { PlateBtn, OutlineBtn, TextLink, Mark } from "@/components/auth/buttons";

export default function WelcomeScreen() {
  const t: any = useT(); const pal: any = PALETTE[useScheme()];
  return (
    <View className="items-center justify-center py-3">
      <Pressable accessibilityRole="button" accessibilityLabel={t.mapClose} onPress={enterAsGuest} hitSlop={8}
        className="absolute top-0 size-[38px] items-center justify-center rounded-full border border-border bg-card" style={{ left: 0 }}>
        <Icon name="x" size={18} color={pal.ink} strokeWidth={2.2} />
      </Pressable>
      <Mark size={56} />
      <Text display weight="700" size={19} className="mt-3 text-center">{t.welcomeTitle}</Text>
      <View className="my-4 w-full max-w-[260px] overflow-hidden rounded-[22px]" style={{ aspectRatio: 5 / 4 }}>
        <Svg xml={welcomeArtSvg()} />
      </View>
      <View className="w-full max-w-[340px] gap-2.5">
        <PlateBtn label={t.welcomeStart} onPress={() => go("auth", { mode: "signup" })} />
        <OutlineBtn label={t.welcomeLogin} onPress={() => go("auth", { mode: "login" })} />
        <TextLink className="mt-3 self-center" text={t.guestBtn} onPress={enterAsGuest} />
      </View>
    </View>
  );
}
