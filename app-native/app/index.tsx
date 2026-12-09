import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useApp } from "@/lib/app";
import LoginRequired from "@/screens/LoginRequired"; import Welcome from "@/screens/Welcome"; import Auth from "@/screens/Auth"; import Quiz from "@/screens/Quiz";
import Home from "@/screens/Home"; import Archive from "@/screens/Archive"; import Favorites from "@/screens/Favorites";
import Social from "@/screens/Social"; import Profile from "@/screens/Profile"; import Settings from "@/screens/Settings";
import OtherProfile from "@/screens/OtherProfile"; import FollowList from "@/screens/FollowList"; import MapScreen from "@/screens/MapScreen";
import BottomNav from "@/components/BottomNav";
import { MapFab } from "@/components/home/PfBar";
import NoticeBanner from "@/components/NoticeBanner";
import ActivityDetail from "@/components/ActivityDetail";
import FilterSheet from "@/components/FilterSheet";
import MapSheet from "@/components/MapSheet";

// Navigation is the same screen + back-stack as the web port (lib/app.ts: go / back / goRoot).
// Expo Router hosts it as the single route.
const SCREENS = { welcome: Welcome, auth: Auth, quiz: Quiz, home: Home, archive: Archive, favorites: Favorites, social: Social,
  profile: Profile, settings: Settings, otherProfile: OtherProfile, followList: FollowList, map: MapScreen };
const NO_NAV = new Set(["welcome", "auth", "quiz"]);

export default function Index() {
  useApp();
  const insets = useSafeAreaInsets();
  const Screen = SCREENS[S.screen];
  const gated = S.isGuest && ["favorites", "social", "profile"].includes(S.screen);
  const showNav = !NO_NAV.has(S.screen);
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* keyed by screen so the scroll position resets when the screen changes */}
      <ScrollView key={S.screen} className="flex-1" contentContainerClassName="mx-auto w-full max-w-[430px] gap-5 px-3.5 pb-10 pt-3" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={showNav}>
        {gated ? <LoginRequired kind={S.screen} /> : <Screen />}
      </ScrollView>
      {S.screen === "home" && S.activitiesStatus === "ready" && <MapFab />}
      {showNav && <BottomNav />}
      <ActivityDetail /><FilterSheet /><MapSheet /><NoticeBanner />
    </View>
  );
}
