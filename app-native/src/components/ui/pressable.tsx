// The app's Pressable: React Native's own, plus a record of every press for the admin dashboard
// (lib/track.ts). Every file imports Pressable from here, not from "react-native", so no button is missed.
// `trackFrom` names the file the button is drawn in; the button's name is its accessibility label, a
// `label`/`title` prop, or the text inside it.
import * as React from "react";
import { Pressable as RNPressable, type GestureResponderEvent, type PressableProps } from "react-native";
import { trackPress } from "@/lib/track";

declare module "react-native" {
  interface PressableProps {
    /** The file the button is drawn in, recorded with each press. */
    trackFrom?: string;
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
export function Pressable({ trackFrom, onPress, ...rest }: React.ComponentProps<typeof RNPressable>) {
  const handlePress = onPress
    ? (e: GestureResponderEvent) => {
        try { trackPress(labelOf(rest), trackFrom || ""); } catch { /* tracking never blocks the button */ }
        onPress(e);
      }
    : undefined;
  return <RNPressable {...rest} onPress={handlePress} />;
}
