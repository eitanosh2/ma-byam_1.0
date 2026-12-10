import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, View, type StyleProp, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { parseLoops, type LoopSpec, type ParsedArt } from "@/art/loop";
import { reduceMotion } from "@/components/ui/motion";
import { useColorScheme } from "nativewind";
import { ICONS, categoryArtSvg, bannerArtSvg } from "@/art/art";
import { PALETTE } from "@/theme";

/** The art strings were written for the web: they use CSS variables (var(--forest)) and class names, which react-native-svg does not know. Resolve them against the palette for the current scheme. */
export function resolveSvg(xml: string, scheme: "light" | "dark") {
  const pal: Record<string, string> = PALETTE[scheme] as any;
  return xml
    .replace(/var\(\s*--([\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_m, name, fb) => pal[name] ?? fb ?? "#000")
    .replace(/\sclass="[^"]*"/g, "")
    .replace(/mix-blend-mode:[^;"]*;?/g, "");
}
export const useScheme = (): "light" | "dark" => (useColorScheme().colorScheme === "dark" ? "dark" : "light");

/** Renders one of our own generated SVG strings. `ratio` = width / height of the viewBox when the art should keep its shape.
 *  A drawing with moving parts (loop() in art/loop.ts) plays them, unless the device asks for reduced motion. */
export function Svg({ xml, width, height, style, preserve }: { xml: string; width?: number | string; height?: number | string; style?: StyleProp<ViewStyle>; preserve?: string }) {
  const scheme = useScheme();
  const art = reduceMotion() ? null : parseLoops(xml);
  if (art) return <LoopArt art={art} scheme={scheme} width={width} height={height} style={style} preserve={preserve} />;
  return (
    <View style={style} pointerEvents="none">
      <SvgXml xml={resolveSvg(xml, scheme)} width={(width ?? "100%") as any} height={(height ?? "100%") as any} preserveAspectRatio={preserve} />
    </View>
  );
}

const native = Platform.OS !== "web";

/** One moving group, drawn in a square centred on its pivot (big enough to hold the whole drawing), so turning and growing happen around the pivot. */
function LoopLayer({ spec, inner, vb, s, ox, oy, scheme }: { spec: LoopSpec; inner: string; vb: number[]; s: number; ox: number; oy: number; scheme: "light" | "dark" }) {
  const v = useRef(new Animated.Value(0)).current;
  const { kind, ms, delay, amt } = spec;
  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    const body = kind === "spin"
      ? Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: native }))
      : Animated.loop(Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: ms / 2, easing: ease, useNativeDriver: native }),
          Animated.timing(v, { toValue: 0, duration: ms / 2, easing: ease, useNativeDriver: native })
        ]));
    const anim = delay ? Animated.sequence([Animated.delay(delay), body]) : body;
    anim.start();
    return () => anim.stop();
  }, []);
  const [cx, cy] = spec.c;
  const [vx, vy, vw, vh] = vb;
  const R = Math.max(Math.hypot(cx - vx, cy - vy), Math.hypot(vx + vw - cx, cy - vy), Math.hypot(cx - vx, vy + vh - cy), Math.hypot(vx + vw - cx, vy + vh - cy));
  const io = (a: any, b: any) => v.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const motion: any =
    kind === "spin" ? { transform: [{ rotate: io("0deg", "360deg") }] }
    : kind === "sway" ? { transform: [{ rotate: io(`${-amt}deg`, `${amt}deg`) }] }
    : kind === "bob" ? { transform: [{ translateY: io(-amt * s, amt * s) }] }
    : kind === "drift" ? { transform: [{ translateX: io(-amt * s, amt * s) }] }
    : kind === "pulse" ? { transform: [{ scale: io(1, 1 + amt) }] }
    : { opacity: io(1, amt) };
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: ox + (cx - R - vx) * s, top: oy + (cy - R - vy) * s, width: 2 * R * s, height: 2 * R * s }, motion]}>
      <SvgXml xml={resolveSvg(`<svg viewBox="${cx - R} ${cy - R} ${2 * R} ${2 * R}">${inner}</svg>`, scheme)} width="100%" height="100%" />
    </Animated.View>
  );
}

/** A drawing with moving parts: still runs and moving groups stacked in drawing order, all placed the way preserveAspectRatio would place the whole. */
function LoopArt({ art, scheme, width, height, style, preserve }: { art: ParsedArt; scheme: "light" | "dark"; width?: number | string; height?: number | string; style?: StyleProp<ViewStyle>; preserve?: string }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const vb = art.viewBox;
  const [, , vw, vh] = vb;
  let layers: React.ReactNode = null;
  if (box) {
    const pa = (preserve || art.preserve || "xMidYMid meet").split(/\s+/);
    const slice = pa[1] === "slice";
    const s = slice ? Math.max(box.w / vw, box.h / vh) : Math.min(box.w / vw, box.h / vh);
    const cw = vw * s, ch = vh * s;
    const al = (spec: string, free: number) => (/Min/.test(spec) ? 0 : /Max/.test(spec) ? free : free / 2);
    const ox = al((pa[0] || "").slice(0, 4), box.w - cw), oy = al((pa[0] || "").slice(4), box.h - ch);
    layers = art.parts.map((p, i) => "still" in p
      ? <View key={i} pointerEvents="none" style={{ position: "absolute", left: ox, top: oy, width: cw, height: ch }}>
          <SvgXml xml={resolveSvg(`<svg viewBox="${vb.join(" ")}">${p.still}</svg>`, scheme)} width="100%" height="100%" />
        </View>
      : <LoopLayer key={i} spec={p.loop} inner={p.inner} vb={vb} s={s} ox={ox} oy={oy} scheme={scheme} />);
  }
  return (
    <View style={style} pointerEvents="none">
      <View style={{ width: (width ?? "100%") as any, height: (height ?? "100%") as any, overflow: "hidden" }}
        onLayout={e => { const { width: w, height: h } = e.nativeEvent.layout; if (!box || box.w !== w || box.h !== h) setBox({ w, h }); }}>
        {layers}
      </View>
    </View>
  );
}

/** A drawn icon from the ICONS registry (never emoji). `color` defaults to the text colour passed in. */
export function Icon({ name, size = 20, color = "#111111", strokeWidth = 1.9 }: { name: string; size?: number; color?: string; strokeWidth?: number }) {
  const xml = `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${(ICONS as any)[name] || ""}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
}

/** Generated poster for an activity (the real photo goes on top: see ActivityImage in the screens). */
export function PlateArt({ a, style }: { a: any; style?: StyleProp<ViewStyle> }) {
  return <Svg xml={categoryArtSvg(a)} style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0 }, style]} preserve="xMidYMid slice" />;
}
export function BannerArt({ seed, style }: { seed: string; style?: StyleProp<ViewStyle> }) {
  return <Svg xml={bannerArtSvg(seed)} style={style} preserve="xMidYMid slice" />;
}
