import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { Svg } from "@/components/shared/Svg";
import { reduceMotion } from "@/components/ui/motion";
import { LOGIN_PLATES, PLATE_H, PLATE_W, type LoginPlate, type PlateLayer } from "@/art/loginArt";
import { useCol } from "@/lib/home";

const native = Platform.OS !== "web";
const HOLD = 6000, FADE = 700;

/** One moving layer: drawn in the plate's coordinates, cut to its box, and looped forever (still under reduce-motion). */
function Layer({ l, u }: { l: PlateLayer; u: number }) {
  const v = useRef(new Animated.Value(0)).current;
  const { kind, ms } = l.loop;
  useEffect(() => {
    if (reduceMotion()) return;
    const ease = Easing.inOut(Easing.sin);
    const anim = kind === "spin" || kind === "slide"
      ? Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: native }))
      : Animated.loop(Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: ms / 2, easing: ease, useNativeDriver: native }),
          Animated.timing(v, { toValue: 0, duration: ms / 2, easing: ease, useNativeDriver: native })
        ]));
    anim.start();
    return () => anim.stop();
  }, []);
  const [x, y, w, h] = l.box || [0, 0, PLATE_W, PLATE_H];
  const amt = l.loop.amt ?? 0;
  const transform =
    kind === "spin" ? [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }]
    : kind === "slide" ? [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [(l.loop.from ?? 0) * u, (l.loop.to ?? 0) * u] }) }]
    : kind === "bob" ? [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-amt * u, amt * u] }) }]
    : [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: [`${-amt}deg`, `${amt}deg`] }) }];
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", left: x * u, top: y * u, width: w * u, height: h * u, transform: transform as any }}>
      <Svg xml={`<svg viewBox="${x} ${y} ${w} ${h}">${l.xml}</svg>`} />
    </Animated.View>
  );
}

function Plate({ p, u }: { p: LoginPlate; u: number }) {
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="none">
      <Svg xml={`<svg viewBox="0 0 ${PLATE_W} ${PLATE_H}">${p.still}</svg>`} />
      {p.layers.map((l, i) => <Layer key={i} l={l} u={u} />)}
    </View>
  );
}

/**
 * The login sheet's picture (2026-12-11): five Jerusalem plates that take turns every 6 seconds with a cross-fade,
 * each with its own small loop (the tram passes, the windmill turns, the balloon bobs, the kite sways, the sun's rays turn).
 * Starts on a random one so a return visit shows something new; the dots under it pick one. Decorative, so hidden from screen readers.
 */
export function LoginArt({ width = 260 }: { width?: number }) {
  const pal = useCol();
  const N = LOGIN_PLATES.length;
  const [i, setI] = useState(() => Math.floor(Math.random() * N));
  const [prev, setPrev] = useState<number | null>(null);
  const fade = useRef(new Animated.Value(1)).current;
  const show = (next: number) => {
    setI(cur => { if (cur === next) return cur; setPrev(cur); return next; });
  };
  useEffect(() => {
    const t = setInterval(() => setI(cur => { setPrev(cur); return (cur + 1) % N; }), HOLD);
    return () => clearInterval(t);
  }, [i]);
  useEffect(() => {
    if (prev === null) return;
    fade.setValue(reduceMotion() ? 1 : 0);
    Animated.timing(fade, { toValue: 1, duration: reduceMotion() ? 0 : FADE, easing: Easing.out(Easing.quad), useNativeDriver: native })
      .start(() => setPrev(null));
  }, [i]);
  const u = width / PLATE_W;
  return (
    <View className="mb-3 mt-1 items-center gap-2" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View className="overflow-hidden rounded-[22px]" style={{ width, height: width * PLATE_H / PLATE_W }}>
        {prev !== null ? <Plate key={"p" + prev} p={LOGIN_PLATES[prev]} u={u} /> : null}
        <Animated.View key={"c" + i} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: fade }}>
          <Plate p={LOGIN_PLATES[i]} u={u} />
        </Animated.View>
      </View>
      <View className="flex-row gap-1.5">
        {LOGIN_PLATES.map((p, k) => (
          <Pressable trackFrom="LoginArt" key={p.key} trackAs="art_dot" noTrack onPress={() => show(k)} hitSlop={6}
            style={{ width: k === i ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: k === i ? pal.accent : pal.line }} />
        ))}
      </View>
    </View>
  );
}
