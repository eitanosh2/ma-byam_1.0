import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, PanResponder, Pressable, View } from "react-native";
import { useT, isRtl } from "@/lib/app";
import { PostCard } from "@/components/activity/PostCard";
import { Text } from "@/components/ui/text";
import { useCol } from "@/lib/home";

/**
 * One post per view. A swipe or a drag moves exactly one post, and the dots pick a post
 * (the current one is cyan). Native difference from the web: instead of a scroll-snap strip
 * (whose scroll origin flips between platforms in RTL) it is a single slide driven by a pan
 * gesture, so the first post is always at the start side and the direction is explicit.
 */
export function PostCarousel({ list }: { list: any[] }) {
  const t = useT(); const pal = useCol();
  const [idx, setIdx] = useState(0);
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const live = useRef({ idx: 0, n: list.length, w: 0, rtl: isRtl() });
  live.current = { idx, n: list.length, w, rtl: isRtl() };

  // A new list starts at its first post.
  const key = list.map(a => a.id).join(",");
  useEffect(() => { setIdx(0); x.setValue(0); }, [key]);

  const commit = (to: number) => {
    const { idx: cur, w: W, rtl } = live.current;
    if (to === cur || to < 0 || to >= live.current.n) { Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(); return; }
    const s = rtl ? -1 : 1;                 // the side on which the next post lies
    const dirOut = to > cur ? -s : s;       // dragging toward the opposite side brings it in
    Animated.timing(x, { toValue: dirOut * W, duration: 140, useNativeDriver: true }).start(() => {
      setIdx(to); x.setValue(-dirOut * W);
      Animated.timing(x, { toValue: 0, duration: 180, useNativeDriver: true }).start();
    });
  };

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
    onPanResponderMove: (_e, g) => x.setValue(g.dx),
    onPanResponderRelease: (_e, g) => {
      const { idx: cur, rtl } = live.current;
      const s = rtl ? -1 : 1;
      if (Math.abs(g.dx) < 40 && Math.abs(g.vx) < 0.4) { commit(cur); return; }
      // dragging against the side of the next post brings it in
      commit(g.dx * s < 0 ? cur + 1 : cur - 1);
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
  }), []);

  if (!list.length) return <Text size={13.5} className="px-0.5 py-5 text-ink-faint">{t.emptyStateMsg}</Text>;
  const a = list[Math.min(idx, list.length - 1)];
  return (
    <View className="w-full">
      <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ overflow: "hidden", borderRadius: 22 }} {...pan.panHandlers}>
        <Animated.View style={{ transform: [{ translateX: x }] }}><PostCard key={a.id} a={a} /></Animated.View>
      </View>
      <View className="mt-[7px] min-h-[7px] flex-row justify-center gap-1.5">
        {list.length > 1 && list.map((_, k) => (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={`${k + 1} / ${list.length}`} accessibilityState={{ selected: k === idx }}
            onPress={() => commit(k)} hitSlop={6}
            style={{ height: 7, width: k === idx ? 18 : 7, borderRadius: 99, backgroundColor: k === idx ? pal.accent : "rgba(120,110,80,0.25)" }} />
        ))}
      </View>
    </View>
  );
}
