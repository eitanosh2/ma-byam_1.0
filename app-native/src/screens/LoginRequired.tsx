import { View } from "react-native";
import { useT, go, doSignOut } from "@/lib/app";
import { Text } from "@/components/ui/text";
import { EmptyState, Scene } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

/** What a guest sees on a tab that needs an account: the tab stays, the feature asks for a login (Airbnb-style). */
export default function LoginRequired({ kind }: { kind: string }) {
  const t: any = useT();
  const body = kind === "social" ? t.lrSocial : kind === "profile" ? t.lrProfile : t.lrFavorites;
  return (
    <View className="items-center gap-3.5 px-2 pt-16">
      <Scene name="guestGate" height={130} />
      <Text display weight="800" size={26} className="text-center">{t.lrTitle}</Text>
      <View className="items-center gap-1">{String(body).split("\n").map((l, i) => <Text key={i} size={15} className="text-center text-ink-soft">{l}</Text>)}</View>
      <Button trackFrom="LoginRequired" variant="plate" label={t.lrBtn} trackAs="sign_out" onPress={() => doSignOut()} className="mt-2" />
      {kind === "profile" ? <Button trackFrom="LoginRequired" variant="outline" label={t.lrSettings} trackAs="settings" onPress={() => go("settings")} className="w-full" /> : null}
    </View>
  );
}
