import { View } from "react-native";
import { useT, go, doSignOut } from "@/lib/app";
import { Icon, useScheme } from "@/components/shared/Svg";
import { PALETTE } from "@/theme";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";

/** What a guest sees on a tab that needs an account: the tab stays, the feature asks for a login (Airbnb-style). */
export default function LoginRequired({ kind }: { kind: string }) {
  const t: any = useT(); const pal: any = PALETTE[useScheme()];
  const body = kind === "social" ? t.lrSocial : kind === "profile" ? t.lrProfile : t.lrFavorites;
  const icon = kind === "social" ? "users" : kind === "profile" ? "lock" : "heart";
  return (
    <View className="items-center gap-3.5 px-2 pt-24">
      <View className="size-16 items-center justify-center rounded-full bg-secondary"><Icon name={icon} size={28} color={pal.accent} /></View>
      <Text display weight="700" size={22} className="text-center">{t.lrTitle}</Text>
      <View className="items-center gap-1">{String(body).split("\n").map((l, i) => <Text key={i} size={15} className="text-center text-ink-soft">{l}</Text>)}</View>
      <Button variant="plate" label={t.lrBtn} onPress={() => doSignOut()} className="mt-2" />
      {kind === "profile" ? <Button variant="outline" label={t.lrSettings} onPress={() => go("settings")} className="w-full" /> : null}
    </View>
  );
}
