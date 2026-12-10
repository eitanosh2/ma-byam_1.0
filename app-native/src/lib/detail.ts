// Helpers for the activity detail, reviews and map ports (native).
import { Alert, Linking, Platform } from "react-native";
import { PALETTE } from "@/theme";
import { useScheme } from "@/components/shared/Svg";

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
export const SHARE_BASE = "https://noarappproject.github.io/ma-byam_1.0/";
/** Opens WhatsApp (the app on a phone, WhatsApp Web in a browser) with a message and the activity's link ready to send. */
export function shareOnWhatsApp(a: any, message: string) {
  const text = message + "\n" + SHARE_BASE + "?a=" + encodeURIComponent(a.id);
  Linking.openURL("https://wa.me/?text=" + encodeURIComponent(text)).catch(() => {});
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
