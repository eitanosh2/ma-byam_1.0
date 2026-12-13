import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useCol } from "@/lib/home";
import { S, isRtl } from "@/lib/app";
import { Text } from "./text";

/**
 * Small playful motion (2026-12-10): a pop and burst on the heart, a squish on cards, a bounce on tabs,
 * numbers that count up, a shimmer while loading and confetti for big moments.
 * Every piece checks the system's reduce-motion setting and then shows the end state at once.
 * Built on RN's own Animated, so it runs the same on web, iOS and Android.
 */
const native = Platform.OS !== "web";
let reduced = false;
AccessibilityInfo.isReduceMotionEnabled?.().then(v => { reduced = !!v; }).catch(() => {});
AccessibilityInfo.addEventListener?.("reduceMotionChanged", v => { reduced = !!v; });
export const reduceMotion = () => reduced;

/** Grows past its size and settles back each time `trigger` changes (not on first paint). */
export function Pop({ trigger, children, style }: { trigger: unknown; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduced) return;
    s.setValue(0.7);
    Animated.spring(s, { toValue: 1, friction: 3, tension: 160, useNativeDriver: native }).start();
  }, [trigger]);
  return <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>;
}

/** A ring of small dots that fly out and fade, for the moment something is saved. Fires when `trigger` becomes truthy. */
export function Burst({ trigger, color, size = 38 }: { trigger: unknown; color: string; size?: number }) {
  const p = useRef(new Animated.Value(0)).current;
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!trigger || reduced) return;
    setOn(true); p.setValue(0);
    Animated.timing(p, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(() => setOn(false));
  }, [trigger]);
  if (!on) return null;
  const dots = Array.from({ length: 8 }, (_, i) => i);
  return (
    <View pointerEvents="none" style={{ position: "absolute", width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {dots.map(i => {
        const ang = (i / dots.length) * Math.PI * 2;
        const r = size * 0.75;
        return (
          <Animated.View key={i} style={{
            position: "absolute", width: 6, height: 6, borderRadius: 3, backgroundColor: i % 2 ? color : "#D4B04A",
            opacity: p.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(ang) * r] }) },
              { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(ang) * r] }) },
              { scale: p.interpolate({ inputRange: [0, 1], outputRange: [1.2, 0.4] }) },
            ],
          }} />
        );
      })}
    </View>
  );
}

/**
 * A Pressable that sinks a little while held and springs back: cards feel soft under the thumb.
 * `style`/`className` dress the Pressable itself (edge, shadow); `outerStyle` sizes the moving wrapper (a width, a margin).
 * It also takes its turn in the arrival cascade (useCascade, below).
 */
export function Squish({ children, style, outerStyle, className, scaleTo = 0.97, ...rest }: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle>; outerStyle?: StyleProp<ViewStyle>; className?: string; scaleTo?: number }) {
  const s = useRef(new Animated.Value(1)).current;
  const go = (v: number) => { if (!reduced) Animated.spring(s, { toValue: v, friction: 5, tension: 260, useNativeDriver: native }).start(); };
  const cascade = useCascade();
  return (
    <Animated.View style={[outerStyle, cascade]}>
      <Animated.View style={{ transform: [{ scale: s }] }}>
        <Pressable trackFrom="motion" {...rest} style={style} className={className} onPressIn={e => { go(scaleTo); rest.onPressIn?.(e); }} onPressOut={e => { go(1); rest.onPressOut?.(e); }}>
          {children}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

/** A little hop each time `trigger` changes to something truthy, for the tab that was just chosen. */
export function Hop({ trigger, children }: { trigger: unknown; children: ReactNode }) {
  const y = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduced || !trigger) return;
    y.setValue(0);
    Animated.sequence([
      Animated.timing(y, { toValue: -5, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.spring(y, { toValue: 0, friction: 3.5, tension: 220, useNativeDriver: native }),
    ]).start();
  }, [trigger]);
  return <Animated.View style={{ transform: [{ translateY: y }] }}>{children}</Animated.View>;
}

/** A number that counts up from 0 the first time it shows, then follows changes directly. */
export function CountUp({ value, ...textProps }: { value: number } & React.ComponentProps<typeof Text>) {
  const [n, setN] = useState(reduced ? value : 0);
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current || reduced || value <= 0) { setN(value); return; }
    shown.current = true;
    const start = Date.now(); const dur = Math.min(900, 300 + value * 60);
    let raf: any;
    const tick = () => {
      const k = Math.min(1, (Date.now() - start) / dur);
      setN(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <Text {...textProps}>{n}</Text>;
}

/** A soft pulsing block that stands in for content still loading (instead of "…"). */
export function Shimmer({ height = 16, width = "100%", radius = 10, style }: { height?: number; width?: number | `${number}%`; radius?: number; style?: StyleProp<ViewStyle> }) {
  const pal = useCol();
  const o = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(o, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      Animated.timing(o, { toValue: 0.55, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return <Animated.View style={[{ height, width, borderRadius: radius, backgroundColor: pal["accent-wash"], opacity: o }, style]} />;
}

/** Three dots that take turns stretching up, for a short wait. */
export function Dots({ color }: { color?: string }) {
  const pal = useCol();
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.stagger(140, vals.map(v => Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 220, useNativeDriver: native }),
      Animated.timing(v, { toValue: 0, duration: 220, useNativeDriver: native }),
    ]))));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <View className="flex-row items-center justify-center gap-1.5" accessibilityRole="progressbar">
      {vals.map((v, i) => <Animated.View key={i} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color || pal.accent,
        transform: [{ scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }] }} />)}
    </View>
  );
}

/** Confetti in the palette's colours, falling once across its parent. */
export function Confetti({ colors, count = 36, height = 520 }: { colors: string[]; count?: number; height?: number }) {
  const pieces = useRef(Array.from({ length: count }, (_, i) => ({
    x: Math.random(), delay: Math.random() * 380, drift: (Math.random() - 0.5) * 80, spin: (Math.random() - 0.5) * 720,
    w: 6 + Math.random() * 6, h: 9 + Math.random() * 7, round: i % 3 === 0, color: colors[i % colors.length], v: new Animated.Value(0),
  }))).current;
  useEffect(() => {
    if (reduced) return;
    Animated.parallel(pieces.map(p => Animated.timing(p.v, { toValue: 1, duration: 1700 + Math.random() * 700, delay: p.delay, easing: Easing.in(Easing.quad), useNativeDriver: native }))).start();
  }, []);
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height, overflow: "hidden" }}>
      {pieces.map((p, i) => (
        <Animated.View key={i} style={{
          position: "absolute", top: -20, left: `${p.x * 100}%`, width: p.w, height: p.round ? p.w : p.h, borderRadius: p.round ? p.w : 2, backgroundColor: p.color,
          opacity: p.v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) },
            { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
            { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.spin}deg`] }) },
          ],
        }} />
      ))}
    </View>
  );
}

/** Rises in from a little below and fades in once, on mount. */
export function RiseIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => { if (!reduced) Animated.spring(v, { toValue: 1, friction: 6, tension: 90, delay, useNativeDriver: native } as any).start(); }, []);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>{children}</Animated.View>;
}

// ------------------------------------------------------------------ screen transitions (2026-12-11)
// Switching tabs pops the new screen in; going deeper slides it in from the reading direction's far side
// (from the left in Hebrew and Arabic), and going back slides it in from the other side. Springy but short:
// the screen is readable at once (it starts at 0.35 opacity) and has settled in about 0.3s.

/** Wraps a screen's content; mount it with a key per screen so each arrival plays once. */
/** The wrapper must carry the page's 20px rhythm itself: the ScrollView's gap only reaches its direct child. */
export function ScreenEnter({ children }: { children: ReactNode }) {
  const kind = S.navKind;
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) return;
    Animated.spring(v, { toValue: 1, speed: 18, bounciness: kind === "tab" ? 9 : 6, useNativeDriver: native }).start();
  }, []);
  const opacity = v.interpolate({ inputRange: [0, 0.6], outputRange: [0.35, 1], extrapolate: "clamp" });
  if (kind === "tab") {
    return <Animated.View style={{ gap: 20, opacity, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }}>{children}</Animated.View>;
  }
  // RTL: deeper comes from the left (negative x); LTR: from the right. Back is the mirror.
  const from = (kind === "push" ? -1 : 1) * (isRtl() ? 1 : -1) * 44;
  return <Animated.View style={{ gap: 20, opacity, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }}>{children}</Animated.View>;
}

/**
 * Keeps a full-screen sheet (activity detail, its map) on screen while it slides away, and gives the style for both ways:
 * it rises from a little below with a bounce when `openId` is set, and sinks and fades when it is cleared.
 * Returns the id to render (the last one, until the exit has finished).
 */
export function useSheetPresence(openId: string | null) {
  const [shown, setShown] = useState<string | null>(openId);
  const wasOpen = useRef(!!openId);
  const v = useRef(new Animated.Value(openId ? 1 : 0)).current;
  useEffect(() => {
    if (openId) {
      setShown(openId);
      if (!wasOpen.current) {
        wasOpen.current = true;
        if (reduced) v.setValue(1);
        else { v.setValue(0); Animated.spring(v, { toValue: 1, speed: 16, bounciness: 7, useNativeDriver: native }).start(); }
      }
    } else if (wasOpen.current) {
      wasOpen.current = false;
      if (reduced) { setShown(null); return; }
      Animated.timing(v, { toValue: 0, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: native })
        .start(({ finished }) => { if (finished && !wasOpen.current) setShown(null); });
    }
  }, [openId]);
  const style = {
    opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1], extrapolate: "clamp" as const }),
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [90, 0] }) }],
  };
  return { id: shown, style };
}

// The cascade: cards and rows that mount right after a screen change drop in one after another, 35ms apart
// (at most 8 steps), each in 0.22s, so a full screen has landed within about half a second.
let cascadeNav = 0, cascadeSlot = 0;
export function useCascade() {
  const init = useRef<{ v: Animated.Value; delay: number } | null>(null);
  if (!init.current) {
    const fresh = !reduced && Date.now() - S.navAt < 600;
    if (fresh && cascadeNav !== S.navAt) { cascadeNav = S.navAt; cascadeSlot = 0; }
    init.current = { v: new Animated.Value(fresh ? 0 : 1), delay: fresh ? Math.min(cascadeSlot++, 8) * 35 : 0 };
  }
  const { v, delay } = init.current;
  useEffect(() => {
    if ((v as any)._value === 1) return;
    Animated.timing(v, { toValue: 1, duration: 220, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, []);
  return { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };
}

/** A wrapper that takes its turn in the cascade. */
export function Cascade({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useCascade();
  return <Animated.View style={[style, c]}>{children}</Animated.View>;
}
