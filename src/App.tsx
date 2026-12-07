import { S, useApp } from "@/lib/app";
import BottomNav from "@/components/BottomNav";
import NoticeBanner from "@/components/NoticeBanner";
import ActivityDetail from "@/components/ActivityDetail";
import MapSheet from "@/components/MapSheet";
import FilterSheet from "@/components/FilterSheet";
import Welcome from "@/screens/Welcome";
import Auth from "@/screens/Auth";
import Quiz from "@/screens/Quiz";
import Home from "@/screens/Home";
import Archive from "@/screens/Archive";
import Favorites from "@/screens/Favorites";
import Social from "@/screens/Social";
import Profile from "@/screens/Profile";
import Settings from "@/screens/Settings";
import OtherProfile from "@/screens/OtherProfile";
import FollowList from "@/screens/FollowList";
import MapScreen from "@/screens/MapScreen";

const SCREENS = { welcome: Welcome, auth: Auth, quiz: Quiz, home: Home, archive: Archive, favorites: Favorites,
  social: Social, profile: Profile, settings: Settings, otherProfile: OtherProfile, followList: FollowList, map: MapScreen };
const NO_NAV = new Set(["welcome", "auth", "quiz"]);

export default function App() {
  useApp();
  const Screen = SCREENS[S.screen];
  const showNav = !NO_NAV.has(S.screen);
  return (
    <div className={showNav ? "pb-24" : ""}>
      <main className="mx-auto flex w-full max-w-[430px] flex-col gap-5 px-3.5 pb-10 pt-5">
        {S.booted ? <Screen /> : null}
      </main>
      {showNav && <BottomNav />}
      <ActivityDetail />
      <FilterSheet />
      <MapSheet />
      <NoticeBanner />
    </div>
  );
}
