// Helpers for the activity detail, reviews and map ports (native).
import { Alert, Linking, Platform, Share } from "react-native";
import { PALETTE } from "@/theme";
import { useScheme } from "@/components/shared/Svg";
import { S, notify, withSharer } from "@/lib/app";

/** Palette hex values for the current light/dark scheme (SVG strokes, map pins and other places a class cannot reach). */
export function useColors(): Record<string, string> {
  return PALETTE[useScheme()] as any;
}
/** The ink of a category (--cat-<category>), falling back to the accent. */
export const catInk = (pal: Record<string, string>, category: string) => pal["cat-" + category] || pal.accent;

export function openUrl(url: string) {
  Linking.openURL(url).catch(() => {});
}

/** The public address of the site; an activity opens from it with ?a=<id>. */
export const SHARE_BASE = "https://eitanosh2.github.io/ma-byam_1.0/";
/** The link that opens one activity's own page. */
export const activityLink = (a: any) => withSharer(SHARE_BASE + "?a=" + encodeURIComponent(a.id));

/** Opens the system share sheet (every app that accepts text: WhatsApp, Telegram, SMS, mail, copy…) with a message and the activity's link.
 *  Browsers without a share sheet (most computers) get the app's own list of apps instead (ShareOutSheet). */
export function shareActivity(a: any, message: string) { return shareUrl(a.title, message, activityLink(a)); }
/** The same sheet for any link (an invite, too). */
export async function shareUrl(title: string, message: string, url: string) {
  try {
    if (Platform.OS === "web") {
      const nav: any = typeof navigator !== "undefined" ? navigator : null;
      if (nav?.share) {
        try { await nav.share({ title, text: message, url }); return; }
        catch (e: any) { if (e?.name === "AbortError") return; } // dismissed; any other failure falls through to the list
      }
      S.shareOut = { title, message, url }; notify();
      return;
    }
    // iOS shows the url as its own item; Android only sends the message, so the link goes in the text there.
    await Share.share(Platform.OS === "ios" ? { message, url } : { message: message + "\n" + url });
  } catch { /* dismissed */ }
}

/** A yes/no question. window.confirm on web (Alert.alert does nothing there), Alert on device. */
export function confirmAsync(message: string, okLabel = "OK", cancelLabel = "Cancel"): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(typeof window !== "undefined" ? window.confirm(message) : false);
  return new Promise(resolve => {
    Alert.alert("", message, [
      { text: cancelLabel, style: "cancel", onPress: () => resolve(false) },
      { text: okLabel, style: "destructive", onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

/**
 * The "friends who saved this" sentence is written as an HTML string per language (names wrapped in <b>).
 * Split it into plain and name parts so the names can be pressable Text instead of HTML.
 * `names` are the display names; the result alternates { text } and { nameIndex }.
 */
export function splitSavedBy(line: (names: string[], total: number) => string, names: string[], total: number) {
  const html = line(names.map((_, i) => `@@${i}@@`), total);
  const parts: ({ text: string } | { nameIndex: number })[] = [];
  const re = /<b>@@(\d+)@@<\/b>/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m.index > last) parts.push({ text: html.slice(last, m.index).replace(/<[^>]+>/g, "") });
    parts.push({ nameIndex: Number(m[1]) });
    last = m.index + m[0].length;
  }
  if (last < html.length) parts.push({ text: html.slice(last).replace(/<[^>]+>/g, "") });
  return parts;
}

export const googleDirectionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
