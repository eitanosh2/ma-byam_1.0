// The app's Pressable: React Native's own, plus a record of every press for the admin dashboard
// (lib/track.ts). Every file imports Pressable from here, not from "react-native", so no button is missed.
// `trackFrom` names the file the button is drawn in; the button's name is its accessibility label, a
// `label`/`title` prop, or the text inside it.
import * as React from "react";
import { Platform, Pressable as RNPressable, type GestureResponderEvent, type PressableProps } from "react-native";
import { trackPress, actionName } from "@/lib/track";

declare module "react-native" {
  interface PressableProps {
    /** The file the button is drawn in, recorded with each press. */
    trackFrom?: string;
    /** What the button does, in snake_case ("login", "save"). Recorded as <screen>_<trackAs>, e.g. welcome_login:
     *  the screen comes from where the button is pressed, so a shared button gets one name per screen. */
    trackAs?: string;
    /** Never record this button's presses (2026-12-20, owner's call): steps on the way to an action that is recorded
     *  anyway (a calendar day, a wheel number, a star before "publish"), decoration, and tap-outside-to-close.
     *  It also gets no name in the dashboard's screen map. */
    noTrack?: boolean;
  }
}

/** The text a node would show, as far as it can be read from its props (custom components are not rendered). */
function textOf(node: unknown, depth = 0): string {
  if (node == null || typeof node === "boolean" || depth > 8) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(n => textOf(n, depth + 1)).filter(Boolean).join(" ");
  if (React.isValidElement(node)) {
    const p = node.props as any;
    if (typeof p.accessibilityLabel === "string" && p.accessibilityLabel) return p.accessibilityLabel;
    if (typeof p.label === "string" && p.label) return p.label;
    if (typeof p.title === "string" && p.title) return p.title;
    return textOf(p.children, depth + 1);
  }
  return "";
}

function labelOf(p: PressableProps & { label?: unknown; title?: unknown }): string {
  if (typeof p.accessibilityLabel === "string" && p.accessibilityLabel) return p.accessibilityLabel;
  const aria = (p as any)["aria-label"];
  if (typeof aria === "string" && aria) return aria;
  if (typeof p.label === "string" && p.label) return p.label;
  if (typeof p.title === "string" && p.title) return p.title;
  const kids = typeof p.children === "function"
    ? (p.children as any)({ pressed: false, hovered: false })
    : p.children;
  return textOf(kids).replace(/\s+/g, " ").trim();
}

// React 19: `ref` is an ordinary prop, so it travels in `rest` to React Native's Pressable.
export function Pressable({ trackFrom, trackAs, noTrack, onPress, ...rest }: React.ComponentProps<typeof RNPressable>) {
  if (noTrack) return <RNPressable {...rest} onPress={onPress} />;
  const handlePress = onPress
    ? (e: GestureResponderEvent) => {
        try { trackPress(labelOf(rest), trackFrom || "", trackAs); } catch { /* tracking never blocks the button */ }
        onPress(e);
      }
    : undefined;
  // On web each button carries the action part of its recorded name (data-track-as), so tools/screen-map.mjs can
  // label it in the screenshots shown on the admin dashboard; the screen part is read when the picture is taken.
  if (onPress && Platform.OS === "web") {
    let name = "";
    try { name = actionName(trackAs, trackFrom || ""); } catch { /* never blocks rendering */ }
    const dataSet = { ...((rest as any).dataSet || {}), trackAs: name };
    return <RNPressable {...rest} {...({ dataSet } as any)} onPress={handlePress} />;
  }
  return <RNPressable {...rest} onPress={handlePress} />;
}
