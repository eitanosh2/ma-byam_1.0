import { useEffect } from "react";
import { AppState, Linking, ScrollView, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { S, useApp, goRoot, signOutHooks, loadFriendMarks, rememberInviteFrom } from "@/lib/app";
import { startBack, syncBack } from "@/lib/backNav";
import { loadBlocks } from "@/lib/safety";
import SafetySheet from "@/components/safety/SafetySheet";
import { setPendingInvite } from "@/lib/crews";
import LoginRequired from "@/screens/LoginRequired"; import Welcome from "@/screens/Welcome"; import Auth from "@/screens/Auth"; import Quiz from "@/screens/Quiz";
import Home from "@/screens/Home"; import Archive from "@/screens/Archive"; import Favorites from "@/screens/Favorites";
import Social from "@/screens/Social"; import Profile from "@/screens/Profile"; import Settings from "@/screens/Settings";
import OtherProfile from "@/screens/OtherProfile"; import FollowList from "@/screens/FollowList"; import MapScreen from "@/screens/MapScreen";
import Crew from "@/screens/Crew"; import Chat from "@/screens/Chat"; import Notifications from "@/screens/Notifications";
import { startNotifEngine, openTarget, openWaiting, markSeen, scanFollows } from "@/lib/notifs";
import { refreshPush, unregisterPush, listenPushTaps } from "@/lib/push";
import { startCloud, stopCloud, closeCloud, forgetCloud, setFollowsHandler } from "@/lib/cloud";
import { loadNotifPrefs } from "@/lib/notifPrefs";
import BottomNav from "@/components/BottomNav";
import { MapFab } from "@/components/home/PfBar";
import HelpSheet, { HelpBar, showsHelpBar } from "@/components/help/HelpSheet";
import { JobsBar, onJobsPage } from "@/components/home/JobsBar";
import Rights from "@/screens/Rights"; import Contact from "@/screens/Contact"; import Recovery from "@/screens/Recovery";
import { refreshTasks } from "@/lib/tasks";
import { watchUsage } from "@/lib/usage";
import NoticeBanner from "@/components/NoticeBanner";
import ActivityDetail from "@/components/ActivityDetail";
import FilterSheet from "@/components/FilterSheet";
import FiltersSheet from "@/components/FiltersSheet";
import SendSheet from "@/components/SendSheet";
import ShareOutSheet from "@/components/ShareOutSheet";
import MapSheet from "@/components/MapSheet";
import { ScreenEnter } from "@/components/ui/motion";

// Navigation is the same screen + back-stack as the web port (lib/app.ts: go / back / goRoot).
// Expo Router hosts it as the single route.
const SCREENS = { welcome: Welcome, auth: Auth, quiz: Quiz, home: Home, archive: Archive, favorites: Favorites, social: Social,
  profile: Profile, settings: Settings, otherProfile: OtherProfile, followList: FollowList, map: MapScreen, crew: Crew, chat: Chat, notifications: Notifications,
  rights: Rights, contact: Contact, recovery: Recovery };
const NO_NAV = new Set(["welcome", "auth", "quiz", "recovery"]);

signOutHooks.before.push(unregisterPush, closeCloud);
signOutHooks.after.push(forgetCloud);
setFollowsHandler(scanFollows);

export default function Index() {
  useApp();
  useEffect(() => {
    startNotifEngine(); refreshPush();
    const stopBack = startBack();
    const sub = AppState.addEventListener("change", s => { if (s === "active") { refreshPush(); loadFriendMarks(60_000); refreshTasks(); } }); // the permission may have changed in the phone's settings
    const off = listenPushTaps(openTarget);
    return () => { stopBack(); sub.remove(); off(); };
  }, []);
  useEffect(() => { syncBack(); watchUsage(); }); // after every render
  useEffect(() => { refreshTasks(); }, [S.currentUserId, S.isGuest, S.achievementsLoaded]);
  // once signed in: crews and chats from the database, and this phone saved for push if it was allowed before (nothing is asked here)
  useEffect(() => { if (!S.currentUserId || S.isGuest) return; loadBlocks(); startCloud(); loadNotifPrefs(); refreshPush(); return stopCloud; }, [S.currentUserId, S.isGuest]);
  useEffect(() => { if (S.booted && S.currentUserId) openWaiting(); }, [S.booted, S.currentUserId, S.screen]);
  useEffect(() => { if (S.currentUserId) markSeen(); }, [S.screen, S.params, S.detailId, S.currentUserId]);
  // an invite link (…?crew=CODE, on the web or as mahbaim://?crew=CODE) opens the join card on the Social tab
  useEffect(() => {
    const take = (url?: string | null) => {
      const m = url && /[?&]crew=([a-z0-9]+)/i.exec(url);
      if (m) { setPendingInvite(m[1]); if (S.booted && !S.isGuest && S.currentUserId) goRoot("social"); }
    };
    take(typeof window !== "undefined" && window.location ? window.location.href : null);
    Linking.getInitialURL().then(take).catch(() => {});
    const sub = Linking.addEventListener("url", e => { rememberInviteFrom(e.url); take(e.url); });
    return () => sub.remove();
  }, []);
  const insets = useSafeAreaInsets();
  const Screen = SCREENS[S.screen];
  const gated = S.isGuest && ["favorites", "social", "profile", "crew", "chat", "notifications"].includes(S.screen);
  // Welcome, sign-up and login are a rounded card over a dimmed home screen; its backdrop swallows touches, only the X or the guest link leaves.
  const sheet = S.screen === "welcome" || S.screen === "auth";
  const showNav = sheet || !NO_NAV.has(S.screen);
  if (sheet) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="flex-1" pointerEvents="none">
          <ScrollView className="flex-1" scrollEnabled={false} showsVerticalScrollIndicator={false} contentContainerClassName="mx-auto w-full gap-5 px-3.5 pb-10 pt-3"><Home /></ScrollView>
          <BottomNav />
        </View>
        <View className="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
          <Pressable trackFrom="index" noTrack accessible={false} className="absolute inset-0" onPress={() => {}} />
          {/* Airbnb-style: a tall sheet that rises over most of the screen, rounded at the top only, a thin strip of the dimmed home above it. */}
          <View className="flex-1 items-center justify-end" style={{ paddingTop: insets.top + 28 }} pointerEvents="box-none">
            <View className="h-full w-full overflow-hidden rounded-t-[30px] bg-card" style={{ shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 12 }}>
              <ScrollView key={S.screen + (S.params?.mode || "")} scrollEnabled={S.screen !== "welcome"} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingBottom: 12 + insets.bottom }} contentContainerClassName="px-6 pt-4"><Screen /></ScrollView>
            </View>
          </View>
        </View>
        <NoticeBanner />
      </View>
    );
  }
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {onJobsPage() && <JobsBar />}
      {/* keyed by screen so the scroll position resets when the screen changes */}
      <ScrollView key={S.screen === "crew" ? `crew-${S.params?.eventId || ""}-${S.params?.step || ""}-${S.params?.view || ""}` : S.screen} className="flex-1" contentContainerClassName="mx-auto w-full gap-5 px-3.5 pb-10 pt-3" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={showNav}>
        <ScreenEnter>{gated ? <LoginRequired kind={S.screen} /> : <Screen />}</ScreenEnter>
      </ScrollView>
      {S.screen === "home" && S.activitiesStatus === "ready" && !S.detailId && <MapFab />}
      {showNav && showsHelpBar() && <HelpBar />}
      {showNav && <BottomNav />}
      <ActivityDetail /><FilterSheet /><FiltersSheet /><MapSheet /><SendSheet /><ShareOutSheet /><HelpSheet /><SafetySheet /><NoticeBanner />
    </View>
  );
}
