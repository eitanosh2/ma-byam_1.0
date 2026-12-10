// Achievement badges (2026-12-11): a shape per category, the category's colour inside, and an edge in
// bronze, silver or gold for the level reached. Glyphs are chunky and two-tone on a 24 grid:
// `a` is the main fill, `b` the accent. Drawn here, nothing copied.
import type { AchCat } from "@/lib/achDefs";

type Glyph = (a: string, b: string) => string;
const HEART = "M12 20.6C5.2 16.2 3 12.7 3 9.6 3 6.9 5.1 5 7.5 5c1.9 0 3.4 1 4.5 2.6C13.1 6 14.6 5 16.5 5 18.9 5 21 6.9 21 9.6c0 3.1-2.2 6.6-9 11z";
const STAR = "M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z";
const rays = (cx: number, cy: number, r1: number, r2: number, n: number, a: string, w = 2) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const f = (r: number) => `${(cx + Math.cos(t) * r).toFixed(1)} ${(cy + Math.sin(t) * r).toFixed(1)}`;
    return `<path d="M${f(r1)}L${f(r2)}" stroke="${a}" stroke-width="${w}" stroke-linecap="round"/>`;
  }).join("");

export const ACH_GLYPHS: Record<string, Glyph> = {
  heart: (a, b) => `<path d="${HEART}" fill="${a}"/><path d="M7.6 8.2c-1 .3-1.6 1.1-1.7 2.2" stroke="${b}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`,
  tag: (a, b) => `<path d="M3.5 11.6V4.8c0-.7.6-1.3 1.3-1.3h6.8c.4 0 .7.1.9.4l8 8c.5.5.5 1.4 0 1.9l-6.7 6.7c-.5.5-1.4.5-1.9 0l-8-8c-.3-.2-.4-.5-.4-.9z" fill="${a}"/><circle cx="8" cy="8" r="1.8" fill="${b}"/>`,
  calendar: (a, b) => `<rect x="3.5" y="5" width="17" height="15.5" rx="2.6" fill="${a}"/><rect x="3.5" y="5" width="17" height="4.6" rx="2" fill="${b}"/><path d="M8 3v4M16 3v4" stroke="${a}" stroke-width="2" stroke-linecap="round"/><circle cx="8.5" cy="14.4" r="1.3" fill="${b}"/><circle cx="12" cy="14.4" r="1.3" fill="${b}"/><circle cx="15.5" cy="14.4" r="1.3" fill="${b}"/>`,
  compass: (a, b) => `<circle cx="12" cy="12" r="8.6" fill="${a}"/><path d="M15.8 8.2l-2.5 5.1-5.1 2.5 2.5-5.1z" fill="${b}"/><circle cx="12" cy="12" r="1.3" fill="${a}"/>`,
  pin: (a, b) => `<path d="M12 21.5s-6.8-6.2-6.8-11.6a6.8 6.8 0 0 1 13.6 0c0 5.4-6.8 11.6-6.8 11.6z" fill="${a}"/><circle cx="12" cy="9.9" r="2.6" fill="${b}"/>`,
  map: (a, b) => `<path d="M3.5 6.2l5.5-2.2 6 2.2 5.5-2.2v13.8L15 20l-6-2.2-5.5 2.2z" fill="${a}"/><path d="M9 4v13.8M15 6.2V20" stroke="${b}" stroke-width="1.6"/>`,
  layers: (a, b) => `<path d="M12 3.5l8.5 4.6-8.5 4.6-8.5-4.6z" fill="${a}"/><path d="M4.6 11.8l7.4 4 7.4-4 1.1.6-8.5 4.6-8.5-4.6z" fill="${b}"/><path d="M4.6 15.6l7.4 4 7.4-4 1.1.6-8.5 4.6-8.5-4.6z" fill="${a}"/>`,
  steps: (a, b) => `<ellipse cx="8" cy="7.4" rx="2.8" ry="4.2" fill="${a}" transform="rotate(-10 8 7.4)"/><circle cx="8.8" cy="14" r="2" fill="${b}"/><ellipse cx="16" cy="11.4" rx="2.8" ry="4.2" fill="${a}" transform="rotate(10 16 11.4)"/><circle cx="15.2" cy="18" r="2" fill="${b}"/>`,
  search: (a, b) => `<circle cx="10.5" cy="10.5" r="6.5" fill="${a}"/><circle cx="10.5" cy="10.5" r="3.6" fill="${b}"/><path d="M15.4 15.4l5 5" stroke="${a}" stroke-width="3" stroke-linecap="round"/>`,
  flame: (a, b) => `<path d="M12 21c-4 0-6.6-2.7-6.6-6.2 0-3.6 2.6-5.6 3.6-8.8.8 1.6 1.6 2.5 2.6 3 .2-2.6 1.4-4.6 3-6 .4 3.6 4 5.8 4 10.4 0 4.3-2.7 7.6-6.6 7.6z" fill="${a}"/><path d="M12 21c-1.8 0-3-1.2-3-2.9 0-2 1.6-2.7 2.3-4.6.9 1.3 3.7 2.3 3.7 4.6 0 1.7-1.2 2.9-3 2.9z" fill="${b}"/>`,
  repeat: (a, b) => `<path d="M5 12a7 7 0 0 1 11.9-5M19 12a7 7 0 0 1-11.9 5" stroke="${a}" stroke-width="2.8" stroke-linecap="round" fill="none"/><path d="M18.4 2.6l.2 5.6-5.4-1z" fill="${a}"/><path d="M5.6 21.4l-.2-5.6 5.4 1z" fill="${a}"/><circle cx="12" cy="12" r="2.2" fill="${b}"/>`,
  sun: (a, b) => `<circle cx="12" cy="12" r="4.8" fill="${a}"/>${rays(12, 12, 7.4, 9.8, 8, a, 2.2)}<path d="M9.4 11.4h5.2" stroke="${b}" stroke-width="2" stroke-linecap="round"/>`,
  userPlus: (a, b) => `<circle cx="10" cy="8" r="3.8" fill="${a}"/><path d="M3 20c.3-4 3.2-6.4 7-6.4s6.7 2.4 7 6.4z" fill="${a}"/><path d="M18.5 6.6v6M15.5 9.6h6" stroke="${a}" stroke-width="2.4" stroke-linecap="round"/><circle cx="10" cy="8" r="1.4" fill="${b}"/>`,
  people: (a, b) => `<circle cx="9" cy="8.4" r="3.6" fill="${a}"/><path d="M2.6 19.6c.3-3.8 2.9-6 6.4-6s6.1 2.2 6.4 6z" fill="${a}"/><circle cx="16.6" cy="9.2" r="2.8" fill="${b}"/><path d="M14.6 13.9c.6-.2 1.3-.3 2-.3 2.7 0 4.6 1.8 4.8 5h-4.3c-.3-1.9-1.2-3.5-2.5-4.7z" fill="${b}"/>`,
  checklist: (a, b) => `<rect x="4.5" y="3.5" width="15" height="17.5" rx="2.6" fill="${a}"/><path d="M8 9l1.4 1.4L12 7.8M8 15l1.4 1.4L12 13.8M14 9h2.4M14 15h2.4" stroke="${b}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  bubbles: (a, b) => `<path d="M17.4 8.4h1.4c1 0 1.8.8 1.8 1.8v5.2c0 1-.8 1.8-1.8 1.8v2.6l-3.2-2.6h-4.4c-1 0-1.8-.8-1.8-1.8z" fill="${b}"/><path d="M3.5 6.4c0-1.3 1-2.4 2.4-2.4h8.8c1.3 0 2.4 1 2.4 2.4v5.2c0 1.3-1 2.4-2.4 2.4H9l-3.6 3v-3c-1.1-.2-1.9-1.1-1.9-2.4z" fill="${a}"/>`,
  megaphone: (a, b) => `<path d="M4 9.6v4.8c0 .6.4 1 1 1h2.4l7.8 4.2c.7.4 1.6-.1 1.6-.9V5.3c0-.8-.9-1.3-1.6-.9L7.4 8.6H5c-.6 0-1 .4-1 1z" fill="${a}"/><path d="M19.4 9a4 4 0 0 1 0 6" stroke="${a}" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M7.4 9v6" stroke="${b}" stroke-width="1.6"/>`,
  gift: (a, b) => `<path d="M12 8.2c-1.6-3.6-5.6-4-5.6-1.6 0 1.4 2.2 1.6 5.6 1.6zM12 8.2c1.6-3.6 5.6-4 5.6-1.6 0 1.4-2.2 1.6-5.6 1.6z" fill="${a}"/><rect x="3.5" y="8.4" width="17" height="4.4" rx="1.2" fill="${a}"/><rect x="5" y="12.8" width="14" height="8" rx="1.4" fill="${a}"/><path d="M12 8.4v12.4M3.5 12.8h17" stroke="${b}" stroke-width="2"/>`,
  door: (a, b) => `<path d="M6 21V4.6c0-.6.4-1.1 1-1.2l8.6-1.2c.7-.1 1.4.5 1.4 1.2V21z" fill="${a}"/><circle cx="13.6" cy="12.4" r="1.4" fill="${b}"/><path d="M4 21h16" stroke="${a}" stroke-width="2" stroke-linecap="round"/>`,
  orbit: (a, b) => `<ellipse cx="12" cy="12" rx="9.4" ry="4.2" stroke="${a}" stroke-width="2" fill="none" transform="rotate(-25 12 12)"/><circle cx="12" cy="12" r="4" fill="${a}"/><circle cx="19.8" cy="8.4" r="2" fill="${a}"/><circle cx="12" cy="12" r="1.6" fill="${b}"/>`,
  globe: (a, b) => `<circle cx="12" cy="12" r="8.6" fill="${a}"/><path d="M3.6 12h16.8M12 3.4c2.6 2.4 3.8 5.4 3.8 8.6s-1.2 6.2-3.8 8.6c-2.6-2.4-3.8-5.4-3.8-8.6S9.4 5.8 12 3.4z" stroke="${b}" stroke-width="1.5" fill="none"/>`,
  wave: (a, b) => `<path d="M2.6 12c2.1-4.2 4.2-4.2 6.3 0s4.2 4.2 6.3 0 4.2-4.2 6.2 0" stroke="${a}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="5.6" cy="5.4" r="2.4" fill="${a}"/><circle cx="18.4" cy="18.6" r="2.4" fill="${a}"/><circle cx="5.6" cy="5.4" r="1" fill="${b}"/><circle cx="18.4" cy="18.6" r="1" fill="${b}"/>`,
  flag: (a, b) => `<path d="M6 21V3.8" stroke="${a}" stroke-width="2.4" stroke-linecap="round"/><path d="M7 4.2h12l-2.8 4.2L19 12.6H7z" fill="${a}"/><circle cx="11.4" cy="8.4" r="1.6" fill="${b}"/>`,
  star: (a, b) => `<path d="${STAR}" fill="${a}"/><path d="M12 6.8l1.4 2.9" stroke="${b}" stroke-width="1.6" stroke-linecap="round"/>`,
  mic: (a, b) => `<rect x="8.6" y="2.8" width="6.8" height="11.4" rx="3.4" fill="${a}"/><path d="M5.6 11a6.4 6.4 0 0 0 12.8 0" stroke="${a}" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M12 17.4v3.4M8.6 21h6.8" stroke="${a}" stroke-width="2" stroke-linecap="round"/><path d="M10.2 6.4h3.6M10.2 9.2h3.6" stroke="${b}" stroke-width="1.5" stroke-linecap="round"/>`,
  ticket: (a, b) => `<path d="M3.4 8.2V6.4c0-.8.6-1.4 1.4-1.4h14.4c.8 0 1.4.6 1.4 1.4v1.8a3.8 3.8 0 0 0 0 7.6v1.8c0 .8-.6 1.4-1.4 1.4H4.8c-.8 0-1.4-.6-1.4-1.4v-1.8a3.8 3.8 0 0 0 0-7.6z" fill="${a}"/><path d="M12.6 7.6v1.6M12.6 11.2v1.6M12.6 14.8v1.6" stroke="${b}" stroke-width="1.6" stroke-linecap="round"/>`,
  icecream: (a, b) => `<path d="M7.4 11.8h9.2L12 21.6z" fill="${a}"/><path d="M9.4 14.4l3.4 3M10.6 12.4l4 3.4" stroke="${b}" stroke-width="1.2"/><circle cx="9.4" cy="9" r="3.4" fill="${a}"/><circle cx="14.6" cy="9" r="3.4" fill="${a}"/><circle cx="12" cy="5.6" r="3.2" fill="${a}"/><circle cx="12" cy="5.6" r="1.4" fill="${b}"/>`,
  group: (a, b) => `<circle cx="5.4" cy="9.4" r="2.4" fill="${b}"/><path d="M1.6 18.6c.2-2.8 1.7-4.4 3.8-4.4 1 0 1.9.3 2.5.9-.9 1-1.5 2.3-1.7 3.5z" fill="${b}"/><circle cx="18.6" cy="9.4" r="2.4" fill="${b}"/><path d="M22.4 18.6c-.2-2.8-1.7-4.4-3.8-4.4-1 0-1.9.3-2.5.9.9 1 1.5 2.3 1.7 3.5z" fill="${b}"/><circle cx="12" cy="7.4" r="3.2" fill="${a}"/><path d="M6.8 18.8c.2-3.4 2.3-5.6 5.2-5.6s5 2.2 5.2 5.6z" fill="${a}"/>`,
  pencil: (a, b) => `<path d="M4 20l1-4.6L15.6 4.8c.8-.8 2-.8 2.8 0l.8.8c.8.8.8 2 0 2.8L8.6 19z" fill="${a}"/><path d="M13.8 6.6l3.6 3.6" stroke="${b}" stroke-width="1.8"/><path d="M4 20l1-4.6 3.6 3.6z" fill="${b}"/>`,
  camera: (a, b) => `<path d="M3.2 8.6c0-.8.6-1.4 1.4-1.4h2.6l1.5-2.4h6.6l1.5 2.4h2.6c.8 0 1.4.6 1.4 1.4v9.2c0 .8-.6 1.4-1.4 1.4H4.6c-.8 0-1.4-.6-1.4-1.4z" fill="${a}"/><circle cx="12" cy="13" r="3.6" fill="${b}"/>`,
  idcard: (a, b) => `<rect x="2.8" y="5" width="18.4" height="14" rx="2.6" fill="${a}"/><circle cx="8.6" cy="10.6" r="2.4" fill="${b}"/><path d="M5.2 16.4c.4-1.8 1.7-2.8 3.4-2.8s3 1 3.4 2.8z" fill="${b}"/><path d="M14 10h4.4M14 13.4h3" stroke="${b}" stroke-width="1.6" stroke-linecap="round"/>`,
  moon: (a, b) => `<path d="M19.4 14.6A8 8 0 0 1 9.4 4.6a8 8 0 1 0 10 10z" fill="${a}"/><circle cx="17" cy="5" r="1.3" fill="${a}"/><circle cx="20.4" cy="9" r="1" fill="${a}"/><circle cx="10" cy="14.4" r="1.4" fill="${b}"/>`,
  sunrise: (a, b) => `<path d="M5.6 16.4a6.4 6.4 0 0 1 12.8 0z" fill="${a}"/><path d="M3 19.6h18M12 4.4v2.6M5.4 7.4l1.8 1.8M18.6 7.4l-1.8 1.8M2.8 13h2.4M18.8 13h2.4" stroke="${a}" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="14.4" r="1.6" fill="${b}"/>`,
  hourglass: (a, b) => `<path d="M6.4 3h11.2M6.4 21h11.2" stroke="${a}" stroke-width="2.2" stroke-linecap="round"/><path d="M7.6 3.4h8.8c0 4-4.4 5.6-4.4 8.6 0 3 4.4 4.6 4.4 8.6H7.6c0-4 4.4-5.6 4.4-8.6 0-3-4.4-4.6-4.4-8.6z" fill="${a}"/><path d="M9.4 19.4c.6-1.8 2.6-2.6 2.6-3.8 0 1.2 2 2 2.6 3.8z" fill="${b}"/>`,
  bolt: (a, b) => `<path d="M13.4 2.6L5 13.4h5.8l-1.6 8 8.8-11h-6z" fill="${a}"/><path d="M12.2 6.4l-2.4 3.4" stroke="${b}" stroke-width="1.5" stroke-linecap="round"/>`,
  sort: (a, b) => `<rect x="4" y="5" width="16" height="3.2" rx="1.6" fill="${a}"/><rect x="4" y="10.4" width="11" height="3.2" rx="1.6" fill="${a}"/><rect x="4" y="15.8" width="6" height="3.2" rx="1.6" fill="${b}"/>`,
  lock: (a, b) => `<rect x="5" y="10.2" width="14" height="10" rx="2.6" fill="${a}"/><path d="M8.4 10.2V8a3.6 3.6 0 0 1 7.2 0v2.2" stroke="${a}" stroke-width="2.2" fill="none"/><circle cx="12" cy="15" r="1.5" fill="${b}"/>`,
  question: (a, _b) => `<path d="M8.8 8.8a3.3 3.3 0 1 1 4.6 3c-.9.4-1.4 1.1-1.4 2v.6" stroke="${a}" stroke-width="2.8" stroke-linecap="round" fill="none"/><circle cx="12" cy="18.6" r="1.8" fill="${a}"/>`,
  trophy: (a, b) => `<path d="M7 3.5h10v5.4a5 5 0 0 1-10 0z" fill="${a}"/><path d="M7 5.4H4.4c0 2.8 1.2 4.4 3.2 4.8M17 5.4h2.6c0 2.8-1.2 4.4-3.2 4.8" stroke="${a}" stroke-width="1.8" fill="none"/><path d="M10.6 13.4h2.8l.6 3.6h-4z" fill="${a}"/><rect x="7.4" y="17" width="9.2" height="3.6" rx="1.2" fill="${a}"/><path d="M10 6.4v2.4" stroke="${b}" stroke-width="1.6" stroke-linecap="round"/>`
};

// The shape each category wears, on a 60 × 66 box, and where its glyph sits inside: [x, y, scale of the 24 grid].
const stamp = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 25.5 : 29;
    pts.push(`${(30 + Math.cos(t) * r).toFixed(1)} ${(34 + Math.sin(t) * r).toFixed(1)}`);
  }
  return "M" + pts.join("L") + "z";
})();
const starShape = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 15.5 : 30;
    pts.push(`${(30 + Math.cos(t) * r).toFixed(1)} ${(36 + Math.sin(t) * r).toFixed(1)}`);
  }
  return "M" + pts.join("L") + "z";
})();
export const CAT_SHAPES: Record<AchCat, { d: string; at: [number, number, number] }> = {
  save: { d: "M30 60C10 47 3 36 3 25 3 15 10 8 19 8c5 0 9 2.6 11 6.6C32 10.6 36 8 41 8c9 0 16 7 16 17 0 11-7 22-27 35z", at: [16.8, 15.4, 1.1] },
  explore: { d: "M30 63S8 41 8 25a22 22 0 0 1 44 0c0 16-22 38-22 38z", at: [16.2, 11.4, 1.15] },
  regular: { d: "M30 63c-13 0-22-8.6-22-20 0-12 9-17 12-28 3 5 5 8 8.6 9.6C29 16 33 9 38 4c1.4 11.6 14 18 14 33 0 14-9 26-22 26z", at: [18, 31, 1] },
  friends: { d: "M10 5h40c3.3 0 6 2.7 6 6v29c0 3.3-2.7 6-6 6H31L19 58V46h-9c-3.3 0-6-2.7-6-6V11c0-3.3 2.7-6 6-6z", at: [16.2, 11.6, 1.15] },
  voice: { d: starShape, at: [20.4, 27.4, 0.8] },
  irl: { d: stamp, at: [16.2, 20.2, 1.15] },
  me: { d: "M13 6h34a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8V14a8 8 0 0 1 8-8z", at: [15.6, 19.6, 1.2] },
  secret: { d: "M17 7h26l13 16-26 40L4 23z", at: [18.6, 13.6, 0.95] },
  classic: { d: "M30 7a27 27 0 1 1 0 54 27 27 0 0 1 0-54z", at: [16.2, 20.2, 1.15] }
};

export const TIER_INK = ["", "#C98A4B", "#A7B2BD", "#E2B43A"];

/** Hex colour mixed toward another (0 = a, 1 = b). */
function mix(a: string, b: string, t: number) {
  const p = (h: string) => { const x = h.replace("#", ""); const f = x.length === 3 ? x.split("").map(c => c + c).join("") : x.slice(0, 6); return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16)); };
  const [A, B] = [p(a), p(b)];
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

/**
 * One badge as an SVG string (60 × 66 viewBox).
 * tier: 0 locked, 1–3 a level's edge (bronze, silver, gold), or for a one-time achievement 1 = earned.
 * `levelled` says whether the edge means a level; a one-time badge gets a darker edge of its own colour.
 */
export function achBadgeSvg(o: { cat: AchCat; glyph: string; ink: string; tier: number; levelled: boolean; secretLocked?: boolean; ground: string }) {
  const shape = CAT_SHAPES[o.cat];
  const locked = o.tier === 0;
  const fill = locked ? mix(o.ink, o.ground, 0.84) : o.ink;
  const edge = locked ? mix(o.ink, o.ground, 0.62) : o.levelled ? TIER_INK[o.tier] : mix(o.ink, "#000000", 0.28);
  const glyph = ACH_GLYPHS[locked ? (o.secretLocked ? "question" : "lock") : o.glyph] || ACH_GLYPHS.star;
  const a = locked ? mix(o.ink, o.ground, 0.45) : "#ffffff";
  const b = locked ? fill : "rgba(0,0,0,0.2)";
  const [x, y, s] = shape.at;
  const shine = locked ? "" : `<path d="${shape.d}" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.4" transform="translate(30 34) scale(0.86) translate(-30 -34)"/>`;
  return `<svg viewBox="0 0 60 66" xmlns="http://www.w3.org/2000/svg"><path d="${shape.d}" fill="${fill}" stroke="${edge}" stroke-width="${o.levelled && !locked ? 4 : 3}" stroke-linejoin="round"/>${shine}<g transform="translate(${x} ${y}) scale(${s})">${glyph(a, b)}</g></svg>`;
}
