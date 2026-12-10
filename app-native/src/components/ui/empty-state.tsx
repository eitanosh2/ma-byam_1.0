import type { ReactNode } from "react";
import { View } from "react-native";
import { sceneSvg } from "@/art/scenes";
import { Svg } from "@/components/shared/Svg";
import { RiseIn } from "./motion";
import { Text } from "./text";

/** One of the drawn scenes (src/art/scenes.ts) at a given height; the drawings are 120 x 64. */
export function Scene({ name, height = 110 }: { name: string; height?: number }) {
  return <Svg xml={sceneSvg(name)} width={(height * 120) / 64} height={height} style={{ alignSelf: "center" }} />;
}

/** An empty spot: a scene, a short friendly title, a line and an optional button, rising in softly. */
export function EmptyState({ scene, title, body, children, height = 110, card }: { scene: string; title?: ReactNode; body?: ReactNode; children?: ReactNode; height?: number; card?: boolean }) {
  return (
    <RiseIn>
      <View className={"w-full items-center gap-2 px-5 py-6" + (card ? " rounded-2xl border border-border bg-card" : "")}>
        <Scene name={scene} height={height} />
        {title ? <Text display weight="800" size={20} className="mt-1 text-center text-ink">{title}</Text> : null}
        {body ? <Text size={14.5} className="text-center text-ink-soft">{body}</Text> : null}
        {children ? <View className="mt-2 items-center">{children}</View> : null}
      </View>
    </RiseIn>
  );
}
