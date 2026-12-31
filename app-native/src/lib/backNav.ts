// The phone's back button, on Android and in a browser: closes what is on top, then goes back a screen, then to Home, and only
// then leaves. A browser only reports "back" by moving in its history, so while there is something to go back to one spare
// entry is kept there; using it up is the press.
import { BackHandler, Platform } from "react-native";
import { S, back, closeDetail, dismissCelebration, goRoot, notify, openDetail } from "./app";

const ROOTS = new Set(["welcome", "quiz"]);
/** Steps inside a screen (the profile's edit form, for example) that back should undo first. The newest is asked first. */
const inner: (() => boolean)[] = [];
export function onInnerBack(f: () => boolean) { inner.push(f); notify(); return () => { const i = inner.lastIndexOf(f); if (i >= 0) inner.splice(i, 1); }; }

export const canGoBack = () => !!(S.celebrations.length || S.safety || S.helpOpen || S.mapSheetId || S.shareOut || S.sendActivityId || S.detailId || S.filterSheetOpen || S.filtersOpen
  || inner.length || S.stack.length || !(ROOTS.has(S.screen) || S.screen === "home"));

export function goBackOnce(): boolean {
  if (!canGoBack()) return false;
  if (S.celebrations.length) dismissCelebration();
  else if (S.safety) { S.safety = null; notify(); }
  else if (S.helpOpen) { S.helpOpen = false; notify(); }
  else if (S.mapSheetId) { S.mapSheetId = null; notify(); }
  else if (S.shareOut) { S.shareOut = null; notify(); }
  else if (S.sendActivityId) { S.sendActivityId = null; notify(); }
  else if (S.detailId) closeDetail();
  else if (S.filterSheetOpen || S.filtersOpen) { S.filterSheetOpen = false; S.filtersOpen = false; notify(); }
  else if (inner.length && inner[inner.length - 1]()) { /* the screen took it */ }
  else if (S.screen === "auth") goRoot("welcome");
  else {
    const reopen = S.screen === "otherProfile" ? S.params?.reopenDetail : null;
    back("home");
    if (reopen) openDetail(reopen, { count: false });
  }
  return true;
}

let spare = false;
const web = Platform.OS === "web" && typeof window !== "undefined";
/** Called after every render: keeps the spare entry there while it is needed. */
export function syncBack() {
  if (!web || spare || !S.booted || !canGoBack()) return;
  window.history.pushState({ ...(window.history.state || {}), mbBack: true }, ""); spare = true;
}
export function startBack() {
  if (!web) { const sub = BackHandler.addEventListener("hardwareBackPress", goBackOnce); return () => sub.remove(); }
  const popped = () => {
    if (!spare) return;
    spare = false;
    if (goBackOnce()) syncBack();
    else window.history.back(); // nothing left to close: this press leaves
  };
  spare = !!window.history.state?.mbBack; // a reload keeps the entry
  window.addEventListener("popstate", popped);
  return () => window.removeEventListener("popstate", popped);
}
