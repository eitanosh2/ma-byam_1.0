import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { reduceMotion } from "@/components/ui/motion";
import { useCol } from "@/lib/home";

const native = Platform.OS !== "web";
const RAYS = (c: string) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  const p = (t: number) => `${(50 + Math.cos(t) * 50).toFixed(1)} ${(50 + Math.sin(t) * 50).toFixed(1)}`;
  return `<path d="M50 50L${p(a - 0.12)}L${p(a + 0.12)}z" fill="${c}" opacity="0.55"/>`;
}).join("")}</svg>`;

/**
 * Hello (2026-12-11), for "we missed you": the picture springs in, then waves twice, like a hand saying hi.
 * Reduce-motion shows it at rest.
 */
export function HelloPop({ children }: { children: ReactNode }) {
  const pop = useRef(new Animated.Value(reduceMotion() ? 1 : 0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion()) return;
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 4.5, tension: 110, useNativeDriver: native }),
      Animated.timing(wave, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: native })
    ]).start();
  }, []);
  return (
    <Animated.View style={{
      transform: [
        { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
        { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
        { rotate: wave.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: ["0deg", "-7deg", "6deg", "-5deg", "3deg", "0deg"] }) }
      ]
    }}>{children}</Animated.View>
  );
}

/**
 * Pop and spin (2026-12-11, the owner's pick): the badge springs out of nothing with a little twist while
 * gold rays turn behind it and a ring of sparks flies out. About 0.6s for the badge, 1.2s for the rays.
 * Plays on mount; `replay` changing plays it again. Reduce-motion shows the badge at rest.
 */
export function AchPop({ children, size = 190, replay }: { children: ReactNode; size?: number; replay?: unknown }) {
  const pal = useCol();
  const pop = useRef(new Animated.Value(reduceMotion() ? 1 : 0)).current;
  const rays = useRef(new Animated.Value(0)).current;
  const sparks = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion()) return;
    pop.setValue(0); rays.setValue(0); sparks.setValue(0);
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 4.2, tension: 120, useNativeDriver: native }),
      Animated.timing(rays, { toValue: 1, duration: 1200, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.timing(sparks, { toValue: 1, duration: 800, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: native })
    ]).start();
  }, [replay]);
  const colors = [pal.accent, pal.gold, pal["cat-stage"], pal["cat-sport"], pal["cat-jobs"], pal.forest];
  return (
    <View style={{ width: size, height: size * 0.62, alignItems: "center", justifyContent: "center" }}>
      <Animated.View pointerEvents="none" style={{
        position: "absolute", width: size, height: size,
        opacity: rays.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.9, 0] }),
        transform: [
          { scale: rays.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.15] }) },
          { rotate: rays.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "60deg"] }) }
        ]
      }}>
        <SvgXml xml={RAYS(pal.gold)} width={size} height={size} />
      </Animated.View>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <Animated.View key={i} pointerEvents="none" style={{
            position: "absolute", width: 8, height: 8, borderRadius: 2, backgroundColor: colors[i % colors.length],
            opacity: sparks.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateX: sparks.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * size * 0.42] }) },
              { translateY: sparks.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * size * 0.32] }) },
              { scale: sparks.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) }
            ]
          }} />
        );
      })}
      <Animated.View style={{
        transform: [
          { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) },
          { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ["-25deg", "0deg"] }) }
        ]
      }}>
        {children}
      </Animated.View>
    </View>
  );
}
