/**
 * Colour helpers for the happier look (2026-12-10): category inks on content, blue on controls,
 * gold and forest on rewards. Every colour comes from the palette (src/theme.ts), so light and dark both work.
 */

/** Category inks that read well behind a light or dark initial (the two golds are left out for contrast). */
const PERSON_INKS = ["sport", "tech", "music", "stage", "nature", "volunteer", "learning", "gaming", "wellbeing", "jobs"];

/** #RRGGBB plus an alpha (0..1) as #RRGGBBAA. Palette colours are all 6-digit hex. */
export const tint = (hex: string, alpha: number) =>
  /^#[0-9a-f]{6}$/i.test(hex) ? hex + Math.round(alpha * 255).toString(16).padStart(2, "0") : hex;

/** A stable colour per person (same seed, same colour on every screen), for avatars without a picture. */
export function personInk(pal: Record<string, string>, seed: string | null | undefined) {
  let h = 0;
  for (const ch of seed || "?") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pal["cat-" + PERSON_INKS[h % PERSON_INKS.length]] || pal.accent;
}

/** A colour per position, for lists of tags (interests) that have no category of their own. */
export const listInk = (pal: Record<string, string>, i: number) => pal["cat-" + PERSON_INKS[i % PERSON_INKS.length]] || pal.accent;
