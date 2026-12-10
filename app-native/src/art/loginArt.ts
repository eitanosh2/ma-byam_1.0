// Login plates (2026-12-11): a rotation of Jerusalem pictures on the login sheet, each with one simple looped movement.
// Same flat grammar as art.ts: plain shapes in palette colours (var(--x)), curves rather than boxes, no characters.
// Every plate is 100 x 75. A plate is a still picture plus one or more layers; a layer is drawn in the plate's own
// coordinates and cut to `box` (x, y, w, h), so a turning layer turns around the centre of its box. The component
// (components/auth/LoginArt.tsx) moves the layers with Animated, so the same movement plays on web and on phones.
/* eslint-disable */

export type LoopKind = "spin" | "slide" | "bob" | "sway";
export type PlateLayer = { xml: string; box?: [number, number, number, number]; loop: { kind: LoopKind; ms: number; from?: number; to?: number; amt?: number } };
export type LoginPlate = { key: string; still: string; layers: PlateLayer[] };

export const PLATE_W = 100, PLATE_H = 75;

const bg = `<rect width="100" height="75" fill="var(--art-ground)"/>`;
const birds = (pts: [number, number][]) => `<g stroke="var(--ink)" stroke-width=".8" fill="none" stroke-linecap="round">${pts.map(([x, y]) => `<path d="M${x} ${y}q1.6-1.6 3.2 0 1.6-1.6 3.2 0"/>`).join("")}</g>`;
const cypress = (x: number, base: number, h: number, fill = "var(--forest)") =>
  `<path d="M${x - 2.4} ${base}c-1.4-${(h * .3).toFixed(1)} -.6-${(h * .75).toFixed(1)} 2.4-${h}c3 ${(h * .25).toFixed(1)} 3.8 ${(h * .7).toFixed(1)} 2.4 ${h}z" fill="${fill}"/>`;
const olive = (x: number, base: number, s = 1) =>
  `<path d="M${x - .9 * s} ${base}l.4-${7 * s}h${1 * s}l.4 ${7 * s}z" fill="var(--bark)"/>` +
  `<ellipse cx="${x}" cy="${base - 9 * s}" rx="${7.5 * s}" ry="${4.6 * s}" fill="var(--forest)"/><ellipse cx="${x - 4 * s}" cy="${base - 7.4 * s}" rx="${4.2 * s}" ry="${3 * s}" fill="var(--cat-wellbeing)"/>`;
const cloud = (x: number, y: number, s = 1) =>
  `<path d="M${x - 9 * s} ${y}a${4 * s} ${4 * s} 0 0 1 ${6 * s}-${3.4 * s}a${5 * s} ${5 * s} 0 0 1 ${9 * s} ${.6 * s}a${3.4 * s} ${3.4 * s} 0 0 1 ${3 * s} ${2.8 * s}z" fill="var(--surface)"/>`;

// 1. The light rail passing stone houses with arched windows; the tram glides through and comes round again.
const house = (x: number, w: number, h: number) => `<path d="M${x} 52v-${h - 2}q0-2 2-2h${w - 4}q2 0 2 2v${h - 2}z" fill="var(--stone)"/>` +
  `<path d="M${x + w / 2 - 2.6} ${52 - h + 13}v-3.6a2.6 2.6 0 0 1 5.2 0v3.6z" fill="var(--ink)" opacity=".5"/>`;
const tram: LoginPlate = {
  key: "tram",
  still: bg + `<circle cx="24" cy="19" r="11" fill="var(--gold)" opacity=".55"/>` + house(4, 18, 25) + house(24, 14, 32) + house(62, 16, 28) + house(80, 18, 23) +
    cypress(51, 52, 30) + cypress(58.5, 52, 23, "var(--cat-wellbeing)") +
    `<path d="M0 36.5h100" stroke="var(--ink)" stroke-width=".55"/><path d="M12 36.5v15.5M88 36.5v15.5" stroke="var(--ink)" stroke-width=".9"/>` +
    `<path d="M0 52h100v23H0z" fill="var(--forest)" opacity=".22"/><path d="M0 60.5h100" stroke="var(--ink)" stroke-width="1.1"/>`,
  layers: [{
    loop: { kind: "slide", ms: 7000, from: 100, to: -92 },
    xml: `<path d="M14 43.5h58a6 6 0 0 1 6 6v7.6H14z" fill="var(--accent)"/><path d="M44 43.5l6-7M50 36.5h6" stroke="var(--ink)" stroke-width=".75" fill="none"/>` +
      [18, 28, 38, 48, 58].map(x => `<rect x="${x}" y="46.4" width="7" height="5" rx="1.2" fill="var(--surface)"/>`).join("") +
      `<rect x="68" y="46.4" width="6" height="5" rx="1.2" fill="var(--surface)"/><circle cx="24" cy="58.2" r="2.1" fill="var(--ink)"/><circle cx="64" cy="58.2" r="2.1" fill="var(--ink)"/>`
  }]
};

// 2. The windmill above Mishkenot Sha'ananim; its sails turn slowly.
const HUB: [number, number] = [49, 26];
const blade = `<path d="M48.3 5h1.4v21h-1.4z" fill="var(--ink)"/><rect x="50" y="6" width="6.5" height="15" rx=".8" fill="var(--surface)" stroke="var(--ink)" stroke-width=".7"/><path d="M50 11h6.5M50 16h6.5" stroke="var(--ink)" stroke-width=".5"/>`;
const windmill: LoginPlate = {
  key: "windmill",
  still: bg + `<circle cx="78" cy="20" r="13" fill="var(--gold)" opacity=".55"/>` + birds([[14, 15], [24, 9]]) +
    `<path d="M0 56Q22 42 46 50T100 46V75H0z" fill="var(--cat-wellbeing)" opacity=".55"/><path d="M0 62Q30 52 56 59T100 56V75H0z" fill="var(--forest)"/>` +
    `<path d="M41 59 44 27h10l3 32z" fill="var(--accent)"/><path d="M42.5 27Q49 17 55.5 27z" fill="var(--ink)"/>` +
    `<path d="M47 59v-8a2 2 0 0 1 4 0v8z" fill="var(--art-ground)"/><circle cx="49" cy="36" r="1.8" fill="var(--art-ground)"/>` + olive(81, 60),
  layers: [{
    box: [HUB[0] - 22, HUB[1] - 22, 44, 44], loop: { kind: "spin", ms: 9000 },
    xml: [0, 90, 180, 270].map(a => `<g transform="rotate(${a + 18} ${HUB[0]} ${HUB[1]})">${blade}</g>`).join("") + `<circle cx="${HUB[0]}" cy="${HUB[1]}" r="1.7" fill="var(--gold)"/>`
  }]
};

// 3. A hot-air balloon over the Old City wall; it bobs on the air.
const merlons = Array.from({ length: 11 }, (_, i) => `<path d="M${i * 10 - 1} 50v-3.2q0-1.6 1.6-1.6h3.8q1.6 0 1.6 1.6V50z" fill="var(--stone-deep)"/>`).join("");
const balloon: LoginPlate = {
  key: "balloon",
  still: bg + cloud(22, 22, 1.1) + cloud(84, 14, .8) +
    `<path d="M0 50Q25 40 50 46T100 42V75H0z" fill="var(--cat-wellbeing)" opacity=".5"/>` +
    `<path d="M70 50v-14h12v14z" fill="var(--stone-deep)"/><path d="M69 36v-2.4h14V36z" fill="var(--stone-deep)"/><path d="M74.4 44v-3a1.6 1.6 0 0 1 3.2 0v3z" fill="var(--ink)" opacity=".5"/>` +
    merlons + `<path d="M0 50h100v14H0z" fill="var(--stone)"/>` +
    `<path d="M44 64v-7a6 6 0 0 1 12 0v7z" fill="var(--stone-deep)"/>` +
    `<path d="M0 64Q30 60 56 64T100 63V75H0z" fill="var(--forest)"/>`,
  layers: [{
    box: [30, 4, 40, 40], loop: { kind: "bob", ms: 3400, amt: 2.6 },
    xml: `<path d="M50 6c-9 0-14 6.4-14 13.4 0 6.4 5.6 10.6 10.4 14.4h7.2c4.8-3.8 10.4-8 10.4-14.4C64 12.4 59 6 50 6z" fill="var(--accent)"/>` +
      `<path d="M50 6c-3.6 0-5.6 6.4-5.6 13.4 0 6.4 1.6 10.6 2 14.4h7.2c.4-3.8 2-8 2-14.4C55.6 12.4 53.6 6 50 6z" fill="var(--surface)"/>` +
      `<path d="M50 6c-1.2 0-1.8 6.4-1.8 13.4 0 6.4.4 10.6.6 14.4h2.4c.2-3.8.6-8 .6-14.4C51.8 12.4 51.2 6 50 6z" fill="var(--gold)"/>` +
      `<path d="M46.6 33.8l.8 4.4M53.4 33.8l-.8 4.4" stroke="var(--ink)" stroke-width=".5"/><path d="M46.8 38.2h6.4l-.6 3.6a1 1 0 0 1-1 .8h-3.2a1 1 0 0 1-1-.8z" fill="var(--bark)"/>`
  }]
};

// 4. A kite over the park, its string tied to the olive tree; it sways in the wind.
const ANCHOR: [number, number] = [31, 56];
const kite: LoginPlate = {
  key: "kite",
  still: bg + `<circle cx="18" cy="16" r="9" fill="var(--gold)" opacity=".55"/>` + cloud(86, 26, .9) +
    `<path d="M0 52Q30 40 60 48T100 44V75H0z" fill="var(--cat-wellbeing)" opacity=".55"/><path d="M0 60Q26 52 52 58T100 55V75H0z" fill="var(--forest)"/>` +
    olive(24, 60, 1.25) + cypress(88, 58, 20) + cypress(94, 58, 14, "var(--cat-wellbeing)"),
  layers: [{
    box: [ANCHOR[0] - 50, ANCHOR[1] - 50, 100, 100], loop: { kind: "sway", ms: 3800, amt: 6 },
    xml: `<path d="M${ANCHOR[0]} ${ANCHOR[1]}Q52 42 66 22" stroke="var(--ink)" stroke-width=".45" fill="none"/>` +
      `<path d="M66 8l7 9-7 11-7-11z" fill="var(--cat-jobs)"/><path d="M66 8l7 9H59z" fill="var(--gold)"/><path d="M66 8v20M59 17h14" stroke="var(--ink)" stroke-width=".4"/>` +
      `<path d="M66 28q-3 4 0 7t0 8" stroke="var(--ink)" stroke-width=".45" fill="none"/>` +
      `<path d="M66 32l-2.4-1.4v2.8zM66 32l2.4-1.4v2.8z" fill="var(--accent)"/><path d="M66 39.5l-2.4-1.4v2.8zM66 39.5l2.4-1.4v2.8z" fill="var(--cat-stage)"/>`
  }]
};

// 5. The Old City at golden hour: the Dome and the Tower of David under a sun whose rays turn slowly.
const SUN: [number, number] = [72, 22];
const sunset: LoginPlate = {
  key: "sunset",
  still: bg + `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="9" fill="var(--gold)"/>` + birds([[18, 18], [26, 13]]) +
    `<path d="M0 52Q24 44 50 49T100 46V75H0z" fill="var(--cat-wellbeing)" opacity=".5"/>` +
    `<path d="M14 52V31h10v21z" fill="var(--stone-deep)"/><path d="M13 31v-3q0-1.4 1.4-1.4h9.2Q25 26.6 25 28v3z" fill="var(--stone-deep)"/>` +
    `<path d="M17.4 31v-6.8a1.6 1.6 0 0 1 3.2 0V31z" fill="var(--stone-deep)"/><path d="M17.6 40v-3a1.4 1.4 0 0 1 2.8 0v3z" fill="var(--ink)" opacity=".5"/>` +
    `<path d="M40 52V42h22v10z" fill="var(--accent)"/><path d="M42 42a9 9 0 0 1 18 0z" fill="var(--gold)"/><path d="M50.6 33v-2.4" stroke="var(--gold)" stroke-width=".8"/>` +
    `<path d="M0 52h100v8H0z" fill="var(--stone)"/>` + cypress(31, 52, 18) + cypress(70, 52, 22) + cypress(76, 52, 15, "var(--cat-wellbeing)") +
    `<path d="M0 60Q30 56 56 60T100 59V75H0z" fill="var(--forest)"/>`,
  layers: [{
    box: [SUN[0] - 18, SUN[1] - 18, 36, 36], loop: { kind: "spin", ms: 24000 },
    xml: Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2, p = (r: number, d: number) => `${(SUN[0] + Math.cos(a + d) * r).toFixed(2)} ${(SUN[1] + Math.sin(a + d) * r).toFixed(2)}`;
      return `<path d="M${p(11, -.1)}L${p(16.5, 0)}L${p(11, .1)}z" fill="var(--gold)" opacity=".7"/>`;
    }).join("")
  }]
};

export const LOGIN_PLATES: LoginPlate[] = [tram, windmill, balloon, kite, sunset];
