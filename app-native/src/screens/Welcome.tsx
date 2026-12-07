import { View } from "react-native";
import { useT, go, enterAsGuest } from "@/lib/app";
import { welcomeArtSvg } from "@/art/art";
import { Svg } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { PlateBtn, OutlineBtn, TextLink, Mark } from "@/components/auth/buttons";

export default function WelcomeScreen() {
  const t = useT();
  return (
    <View className="items-center justify-center py-3">
      <Mark size={64} />
      <Text display weight="700" size={19} className="mt-3 text-center">{t.welcomeTitle}</Text>
      <View className="my-6 w-full max-w-[300px] overflow-hidden rounded-[22px]" style={{ aspectRatio: 5 / 4 }}>
        <Svg xml={welcomeArtSvg()} />
      </View>
      <View className="w-full max-w-[340px] gap-2.5">
        <PlateBtn label={t.welcomeStart} onPress={() => go("auth", { mode: "signup" })} />
        <OutlineBtn label={t.welcomeLogin} onPress={() => go("auth", { mode: "login" })} />
        <TextLink className="mt-1.5 self-center" text={t.guestBtn} onPress={enterAsGuest} />
      </View>
    </View>
  );
}
