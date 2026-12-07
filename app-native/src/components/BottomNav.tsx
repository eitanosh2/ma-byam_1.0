import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { S, useT, goRoot, type Screen } from "@/lib/app";
import { NAV_ICONS } from "@/art/navIcons";
import { PALETTE } from "@/theme";
import { useScheme } from "@/components/shared/Svg";
import { cn } from "@/lib/utils";

// Guests: home + settings. Accounts: home / favorites / social / profile.
// Settings is reached from the Profile cog for accounts; while it is open the nav marks Profile.
export default function BottomNav() {
  const t = useT(); const scheme = useScheme(); const insets = useSafeAreaInsets();
  const pal: any = PALETTE[scheme];
  const guest = S.isGuest;
  const cur: Screen = S.screen === "settings" && !guest ? "profile" : S.screen;
  const tabs = [
    { id: "home" as Screen, key: "navHome", label: t.homeTab, show: true },
    { id: "favorites" as Screen, key: "navFavorites", label: t.favoritesBtn, show: !guest },
    { id: "social" as Screen, key: "navSocial", label: t.socialTab, show: !guest },
    { id: "profile" as Screen, key: "navProfile", label: t.profileBtn, show: !guest },
    { id: "settings" as Screen, key: "navSettings", label: t.settingsBtn, show: guest },
  ];
  return (
    <View className="flex-row justify-center border-t border-border bg-background px-3.5 pt-2" style={{ paddingBottom: 8 + insets.bottom }}>
      <View className="w-full max-w-[430px] flex-row justify-around">
        {tabs.filter(x => x.show).map(x => {
          const on = cur === x.id; const color = on ? pal.accent : pal["ink-faint"];
          const xml = `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${on ? 2.5 : 1.9}" stroke-linecap="round" stroke-linejoin="round">${NAV_ICONS[x.key]}</svg>`;
          return (
            <Pressable key={x.id} accessibilityRole="tab" accessibilityLabel={x.label} accessibilityState={{ selected: on }} onPress={() => goRoot(x.id)}
              className="flex-1 items-center gap-1 px-1 pb-1.5 pt-2">
              <SvgXml xml={xml} width={25} height={25} />
              <View className={cn("h-[3px] w-[22px] rounded-full", on ? "bg-primary" : "bg-transparent")} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
