// Achievements, levelled up (2026-12-11, the owner's picks: shape badges, pop-and-spin, sparkle sound,
// the "boomer to GOAT" title ladder, title + points + next step under the name; every proposed achievement kept).
// Pure data and arithmetic only: no imports from app.ts, so screens, the check and the badge can all use it.

export type AchCat = "save" | "explore" | "regular" | "friends" | "voice" | "irl" | "me" | "secret" | "classic";
export type AchDef = {
  key: string;
  cat: AchCat;
  glyph: string;
  /** Three thresholds (bronze, silver, gold) for an achievement that counts something. */
  levels?: [number, number, number];
  /** The stored key of the bronze level when it predates levels (first_save became "collector" bronze). */
  bronzeKey?: string;
  secret?: boolean;
  /** No longer earnable; shown under "classics" only to people who already have it. */
  retired?: boolean;
};

export const ACH_CATS: AchCat[] = ["save", "explore", "regular", "friends", "voice", "irl", "me", "secret", "classic"];
export const CAT_INK: Record<AchCat, string> = {
  save: "accent", explore: "cat-sport", regular: "cat-jobs", friends: "cat-stage", voice: "gold",
  irl: "forest", me: "cat-volunteer", secret: "cat-gaming", classic: "ink-soft"
};

export const ACHIEVEMENTS: AchDef[] = [
  { key: "collector", cat: "save", glyph: "heart", levels: [1, 10, 30], bronzeKey: "first_save" },
  { key: "bargain", cat: "save", glyph: "tag", levels: [3, 8, 15] },
  { key: "three_in_week", cat: "save", glyph: "calendar" },

  { key: "curious", cat: "explore", glyph: "compass", levels: [3, 6, 10] },
  { key: "city_walk", cat: "explore", glyph: "pin", levels: [3, 6, 10] },
  { key: "map_explorer", cat: "explore", glyph: "map", levels: [3, 10, 25] },
  { key: "deep_dive", cat: "explore", glyph: "layers" },
  { key: "outside_comfort", cat: "explore", glyph: "steps" },
  { key: "know_place", cat: "explore", glyph: "search" },

  { key: "streak", cat: "regular", glyph: "flame", levels: [3, 7, 30] },
  { key: "weekly", cat: "regular", glyph: "repeat", levels: [4, 8, 16] },
  { key: "weekend_plan", cat: "regular", glyph: "sun" },

  { key: "not_alone", cat: "friends", glyph: "userPlus", levels: [1, 10, 25] },
  { key: "crew", cat: "friends", glyph: "people", levels: [3, 10, 25] },
  { key: "crew_plan", cat: "friends", glyph: "checklist", levels: [1, 5, 15] },
  { key: "chatter", cat: "friends", glyph: "bubbles", levels: [10, 50, 200] },
  { key: "sharer", cat: "friends", glyph: "megaphone", levels: [1, 5, 20] },
  { key: "inviter", cat: "friends", glyph: "gift", levels: [1, 3, 10] },
  { key: "open_door", cat: "friends", glyph: "door" },
  { key: "widen_circle", cat: "friends", glyph: "orbit" },
  { key: "beyond_bubble", cat: "friends", glyph: "globe" },
  { key: "same_mind", cat: "friends", glyph: "wave" },
  { key: "crew_founder", cat: "friends", glyph: "flag" },

  { key: "reviewer", cat: "voice", glyph: "star", levels: [1, 5, 15] },
  { key: "first_voice", cat: "voice", glyph: "mic" },

  { key: "went", cat: "irl", glyph: "ticket", levels: [1, 5, 15] },
  { key: "went_variety", cat: "irl", glyph: "icecream" },
  { key: "went_crew", cat: "irl", glyph: "group" },
  { key: "went_review", cat: "irl", glyph: "pencil" },

  { key: "face_to_name", cat: "me", glyph: "camera" },
  { key: "full_picture", cat: "me", glyph: "idcard" },

  { key: "night_owl", cat: "secret", glyph: "moon", secret: true },
  { key: "early_bird", cat: "secret", glyph: "sunrise", secret: true },
  { key: "last_minute", cat: "secret", glyph: "hourglass", secret: true },
  { key: "quick", cat: "secret", glyph: "bolt", secret: true },

  { key: "changed", cat: "classic", glyph: "repeat", retired: true },
  { key: "organized", cat: "classic", glyph: "sort", retired: true },
  { key: "daily", cat: "classic", glyph: "sun", retired: true }
];
export const ACH_BY_KEY: Record<string, AchDef> = Object.fromEntries(ACHIEVEMENTS.map(a => [a.key, a]));

export const TIER_NAMES_KEY = ["", "bronze", "silver", "gold"] as const;
export const TIER_POINTS = [0, 10, 25, 50];
export const ONCE_POINTS = 20;
export const SECRET_POINTS = 30;

/** The key stored in user_achievements for one level (letters and _ only, as the table's check requires). */
export const levelKey = (d: AchDef, tier: number) => (tier <= 1 ? d.bronzeKey || d.key : `${d.key}_${TIER_NAMES_KEY[tier]}`);

/** Every stored key, mapped back to its achievement and level (0 = a one-time achievement). */
export const ACH_KEY_INDEX: Record<string, { def: AchDef; tier: number }> = {};
ACHIEVEMENTS.forEach(d => {
  if (d.levels) [1, 2, 3].forEach(t => { ACH_KEY_INDEX[levelKey(d, t)] = { def: d, tier: t }; });
  else ACH_KEY_INDEX[d.key] = { def: d, tier: 0 };
});

const has = (earned: { has(k: string): boolean }, k: string) => earned.has(k);
/** Highest level earned (0–3); for a one-time achievement 1 when earned. */
export function tierOf(d: AchDef, earned: { has(k: string): boolean }) {
  if (!d.levels) return has(earned, d.key) ? 1 : 0;
  let t = 0;
  for (let i = 1; i <= 3; i++) if (has(earned, levelKey(d, i))) t = i;
  return t;
}
export const pointsOfKey = (k: string) => {
  const hit = ACH_KEY_INDEX[k];
  if (!hit) return 0;
  if (hit.tier) return TIER_POINTS[hit.tier];
  return hit.def.secret ? SECRET_POINTS : ONCE_POINTS;
};
export function pointsOf(earned: Iterable<string>) {
  let p = 0;
  for (const k of earned) p += pointsOfKey(k);
  return p;
}
/** Steps there are to earn now (retired ones excluded): a level counts as one step. */
export const TOTAL_STEPS = ACHIEVEMENTS.filter(d => !d.retired).reduce((n, d) => n + (d.levels ? 3 : 1), 0);
export const stepsEarned = (earned: Iterable<string>) => {
  let n = 0;
  for (const k of earned) { const hit = ACH_KEY_INDEX[k]; if (hit && !hit.def.retired) n++; }
  return n;
};

/** Points at which each title starts (the titles themselves are in the strings, `ranks`). */
export const RANK_STEPS = [0, 50, 120, 250, 450, 700, 1000, 1400];
export function rankOf(points: number) {
  let i = 0;
  RANK_STEPS.forEach((s, j) => { if (points >= s) i = j; });
  const next = i + 1 < RANK_STEPS.length ? RANK_STEPS[i + 1] : null;
  const from = RANK_STEPS[i];
  return { index: i, next, toNext: next === null ? 0 : next - points, frac: next === null ? 1 : (points - from) / (next - from) };
}
