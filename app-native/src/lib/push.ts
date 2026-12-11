// Real push notifications on phones (Expo push service). On the web the browser's own Notification API is used (see notifs.ts).
// Flow: ask permission -> get this phone's Expo push token -> save it in public.push_tokens -> the send-push function
// (supabase/functions/send-push) delivers messages to it. Needs a development/production build with an EAS projectId;
// Expo Go and simulators cannot receive push, in which case registration quietly reports "unavailable".
import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { S, go } from "./app";
import { sb } from "./supabase";

export type PushResult = "granted" | "denied" | "unavailable";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
  });
}

/** Asks for permission (the system prompt) and saves the push token for the signed-in account. */
export async function registerPush(): Promise<PushResult> {
  if (Platform.OS === "web" || !Device.isDevice || !S.currentUserId) return "unavailable";
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", { name: "עדכונים", importance: Notifications.AndroidImportance.HIGH });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return "denied";
    const projectId = (Constants.expoConfig as any)?.extra?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
    if (!projectId) return "unavailable";
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await sb.from("push_tokens").upsert({ user_id: S.currentUserId, token, platform: Platform.OS }, { onConflict: "token" });
    return error ? "unavailable" : "granted";
  } catch { return "unavailable"; }
}

/** Removes this phone's token (sign-out), so the next person on it gets nothing meant for this account. */
export async function unregisterPush() {
  if (Platform.OS === "web" || !Device.isDevice) return;
  try {
    const projectId = (Constants.expoConfig as any)?.extra?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
    if (!projectId) return;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await sb.from("push_tokens").delete().eq("token", token);
  } catch { /* offline: the server drops dead tokens itself */ }
}

/** Tapping a push opens the screen named in its data ({screen, params}). */
export function listenPushTaps() {
  if (Platform.OS === "web") return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener(r => {
    const d: any = r.notification.request.content.data || {};
    if (d.screen && S.currentUserId) go(d.screen, d.params || {});
  });
  return () => sub.remove();
}
