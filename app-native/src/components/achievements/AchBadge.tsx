import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { ICONS } from "@/art/art";
import { PALETTE } from "@/theme";
import { useScheme } from "@/components/shared/Svg";

/** A rounded hexagon in the achievement ink with its mark in the page colour; locked = faint ink and a lock. size "sm" = 34px, default 52px. */
export function AchBadge({ def, earned, size }: { def: { key: string; icon: string; ink: string }; earned: boolean; size?: "sm" }) {
  const pal: any = PALETTE[useScheme()];
  const px = size === "sm" ? 34 : 52;
  const h = (px * 52) / 48;
  const fill = earned ? pal[def.ink.replace(/^--/, "")] : pal["line"];
  const mark = earned ? pal["bg"] : pal["ink-faint"];
  const inner = (ICONS as any)[earned ? def.icon : "lock"] || "";
  const hex = `<svg viewBox="0 0 48 52"><path d="M24 5 41.3 15v22L24 47 6.7 37V15z" fill="${fill}" stroke="${fill}" stroke-width="4" stroke-linejoin="round"/></svg>`;
  const glyph = `<svg viewBox="0 0 24 24" fill="none" stroke="${mark}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  return (
    <View style={{ width: px, height: h }} aria-hidden>
      <SvgXml xml={hex} width={px} height={h} />
      <View style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, alignItems: "center", justifyContent: "center" }}>
        <SvgXml xml={glyph} width={px * 0.46} height={px * 0.46} />
      </View>
    </View>
  );
}
