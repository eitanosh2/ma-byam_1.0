import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { PALETTE } from "@/theme";
import { useScheme } from "@/components/shared/Svg";
import { achBadgeSvg } from "@/art/achBadge";
import { ACH_KEY_INDEX, CAT_INK, type AchDef } from "@/lib/achDefs";

/**
 * An achievement badge (2026-12-11): its category's shape and colour, the glyph in white, and for a levelled
 * achievement an edge in bronze, silver or gold. tier 0 = locked: faded, with a lock (or a "?" for a secret).
 */
export function AchBadge({ def, tier, size = 52 }: { def: AchDef; tier: number; size?: number }) {
  const pal: any = PALETTE[useScheme()];
  const ink = pal[CAT_INK[def.cat]] || pal.accent;
  const xml = achBadgeSvg({ cat: def.cat, glyph: def.glyph, ink, tier, levelled: !!def.levels, secretLocked: !!def.secret && tier === 0, ground: pal.bg });
  return (
    <View style={{ width: size, height: (size * 66) / 60 }} aria-hidden>
      <SvgXml xml={xml} width={size} height={(size * 66) / 60} />
    </View>
  );
}

/** The badge for one stored key (a level, or a one-time achievement), as notices and the earned sheet show it. */
export function AchBadgeKey({ k, size }: { k: string; size?: number }) {
  const hit = ACH_KEY_INDEX[k];
  if (!hit) return null;
  return <AchBadge def={hit.def} tier={hit.tier || 1} size={size} />;
}
