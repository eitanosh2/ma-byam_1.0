import { Linking, Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";

/** Opens WhatsApp with the text ready to send (the app on a phone, WhatsApp Web on a computer). */
export function shareWhatsApp(text: string) {
  return Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => {});
}
export async function copyText(text: string) {
  try {
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) await navigator.clipboard.writeText(text);
    else await Clipboard.setStringAsync(text);
    return true;
  } catch { return false; }
}
/** The phone's own share sheet (any app). */
export const shareNative = (message: string) => Share.share({ message }).catch(() => {});
