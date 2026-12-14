import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { S, useT, goRoot, type Screen } from "@/lib/app";
import { NAV_ICONS } from "@/art/navIcons";
import { PALETTE } from "@/theme";
import { useScheme } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { Hop } from "@/components/ui/motion";
import { UserAvatar } from "@/components/social/UserAvatar";

// Guests: home + settings. Accounts: home / favorites / social / profile.
// Settings is reached from the Profile cog for accounts; while it is open the nav marks Profile. The map belongs to Home.
// An icon over its name (signed in, Profile shows your own picture, or your initial on your colour, ringed in blue when current); the current tab is blue, its icon in a light blue pill, and the rest grey.
export default function BottomNav() {
  const t = useT(); const scheme = useScheme(); const insets = useSafeAreaInsets();
  const pal: any = PALETTE[scheme];
  const guest = S.isGuest;
  const cur: Screen = S.screen === "settings" ? "profile" : S.screen === "map" || S.screen === "archive" ? "home" : S.screen === "crew" || S.screen === "chat" ? "social" : S.screen;
  const tabs = [
    { id: "home" as Screen, key: "navHome", label: t.homeTab, show: true },
    { id: "favorites" as Screen, key: "navFavorites", label: t.favoritesBtn, show: true },
    { id: "social" as Screen, key: "navSocial", label: t.socialTab, show: true },
    { id: "profile" as Screen, key: "navProfile", label: t.profileBtn, show: true },
    { id: "settings" as Screen, key: "navSettings", label: t.settingsBtn, show: false },
  ];
  return (
    <View className="flex-row justify-center border-t border-border bg-background px-3.5 pt-1.5" style={{ paddingBottom: 6 + insets.bottom }}>
      <View className="w-full flex-row justify-around">
        {tabs.filter(x => x.show).map(x => {
          const on = cur === x.id; const color = on ? pal.accent : pal["ink-soft"];
          const xml = `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${on ? 2.3 : 1.8}" stroke-linecap="round" stroke-linejoin="round">${NAV_ICONS[x.key]}</svg>`;
          return (
            <Pressable trackFrom="BottomNav" key={x.id} accessibilityRole="tab" accessibilityLabel={x.label} accessibilityState={{ selected: on }} trackAs={"tab_" + x.id} onPress={() => goRoot(x.id)}
              className="flex-1 items-center gap-0.5 px-1 pb-1 pt-1">
              <Hop trigger={on}>
                <View className="items-center justify-center rounded-full" style={{ width: 52, height: 30, backgroundColor: on ? pal["accent-wash"] : "transparent" }}>
                  {x.id === "profile" && !guest && S.currentUserId && S.userProfile
                    ? <View style={{ borderRadius: 14, borderWidth: 2, borderColor: on ? pal.accent : "transparent", padding: 1 }}>
                        <UserAvatar u={S.userProfile} size={22} force />
                      </View>
                    : <SvgXml xml={xml} width={24} height={24} />}
                </View>
              </Hop>
              <Text size={10.5} weight={on ? "700" : "600"} numberOfLines={1} style={{ color }}>{x.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
