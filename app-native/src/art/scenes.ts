// Scenes for empty spots and big moments (2026-12-10). Same flat grammar as the rest of art.ts:
// plain shapes in palette colours only (var(--x)), no outlines on the art, no character, curves rather than boxes.
// Most stand on the floating island (isleArtSvg) with one prop added; a few are small stand-alone pictures.
// All are 120 x 64 so they can share one frame.
/* eslint-disable */
import { isleArtSvg, QUIZ_ISLES } from "./art";
import { loop } from "./loop";

const n = (v: number) => +v.toFixed(2);
/** The island with extra shapes drawn over it (before the closing tag). */
const isle = (opts: any, extra = "") => isleArtSvg(opts).replace(/<\/svg>\s*$/, extra + "</svg>");
const open = (inner: string) => `<svg viewBox="0 0 120 64" role="presentation">${inner}</svg>`;

const heart = (x: number, y: number, s: number, fill = "var(--accent)") =>
  `<path d="M${n(x)} ${n(y + 3.6 * s)}C${n(x - 5.4 * s)} ${n(y)} ${n(x - 4.2 * s)} ${n(y - 4.6 * s)} ${n(x - 1.6 * s)} ${n(y - 4.2 * s)}C${n(x - .6 * s)} ${n(y - 4 * s)} ${n(x)} ${n(y - 3 * s)} ${n(x)} ${n(y - 2.4 * s)}C${n(x)} ${n(y - 3 * s)} ${n(x + .6 * s)} ${n(y - 4 * s)} ${n(x + 1.6 * s)} ${n(y - 4.2 * s)}C${n(x + 4.2 * s)} ${n(y - 4.6 * s)} ${n(x + 5.4 * s)} ${n(y)} ${n(x)} ${n(y + 3.6 * s)}z" fill="${fill}"/>`;
const spark = (x: number, y: number, r: number, fill = "var(--gold)") =>
  `<path d="M${x} ${n(y - r)}Q${x} ${y} ${n(x + r)} ${y}Q${x} ${y} ${x} ${n(y + r)}Q${x} ${y} ${n(x - r)} ${y}Q${x} ${y} ${x} ${n(y - r)}z" fill="${fill}"/>`;
const leaf = (x: number, y: number, a: number, len: number, ink: string) =>
  `<path d="M0 0q${n(len / 2)} ${n(-len * .3)} ${len} 0q${n(-len / 2)} ${n(len * .3)} ${-len} 0z" transform="translate(${n(x)} ${n(y)}) rotate(${a})" fill="var(${ink})"/>`;
const bird = (x: number, y: number, body: string, flip = false) =>
  `<g transform="translate(${x} ${y})${flip ? " scale(-1 1)" : ""}"><ellipse cx="0" cy="0" rx="4.2" ry="3.4" fill="var(${body})"/><circle cx="2.8" cy="-2.6" r="2.3" fill="var(${body})"/>` +
  `<path d="M4.8 -2.8l2 .5-2 .6z" fill="var(--gold)"/><circle cx="3.4" cy="-3" r=".45" fill="var(--ink)"/><path d="M-3.6 -.6q-2.6-.4-3.4 1.6 2 .2 3.6-.2z" fill="var(${body})"/>` +
  `<path d="M-1 3.2v1.6M1 3.2v1.6" stroke="var(--bark)" stroke-width=".5" stroke-linecap="round"/></g>`;
/** Courses of rounded stones, offset row to row, like the Wall on the welcome screen but low and wide. */
const stones = (top: number, rows: number, h: number) => {
  let s = "";
  for (let r = 0; r < rows; r++) {
    const y = top + r * h, w = 14 - r * .6, off = r % 2 ? w / 2 : 0;
    for (let x = 6 - off; x < 116; x += w) s += `<rect x="${n(x + .5)}" y="${n(y + .5)}" width="${n(w - 1)}" height="${n(h - 1)}" rx="${n(h * .35)}" fill="var(${(r + Math.round(x / w)) % 3 ? "--stone" : "--stone-deep"})"/>`;
  }
  return s;
};
// Moving versions of the small props: a twinkling spark, a bobbing thing.
const tw = (x: number, y: number, r: number, i = 0, fill = "var(--gold)") => loop("twinkle", spark(x, y, r, fill), { c: [x, y], delay: i * 420 });
const hills = `<path d="M0 50C18 40 34 40 52 48S86 38 120 46V64H0z" fill="var(--cat-wellbeing)"/><path d="M0 56C26 48 50 50 70 56S104 50 120 54V64H0z" fill="var(--forest)"/>`;

export const SCENES: Record<string, () => string> = {
  // Favorites, empty: a basket under an olive tree, a blue heart floating over it.
  favorites: () => isle({ trees: [["olive", 40, 1.25], ["bush", 92, 2.4]], flowers: [28, 54, 86] },
    `<path d="M60 41.2h15l-1.8 6.4h-11.4z" fill="var(--bark)"/><path d="M61.6 43.2h11.8M62.3 45.4h10.4" stroke="var(--stone-deep)" stroke-width=".7"/>` +
    `<path d="M62.6 41.2c0-5.4 9.8-5.4 9.8 0" stroke="var(--bark)" stroke-width="1.1" fill="none"/>${loop("bob", heart(67.5, 25, 1.25), { c: [67.5, 25], amt: 1.4 })}${tw(78, 22, 1.6)}${tw(57, 27, 1.1, 1)}`),
  // No results: the signpost alone on the island, birds circling it.
  noResults: () => isle({ trees: [["cypress", 30, 15], ["bush", 86, 2.4]], post: 60, flowers: [44, 74, 94], birds: [[70, 12], [78, 8], [86, 13]] }),
  // Chats, empty: two birds on an olive branch, facing each other.
  chats: () => open(`<path d="M8 42C34 36 70 34 112 40" stroke="var(--bark)" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
    leaf(24, 40, -120, 7, "--forest") + leaf(30, 39, 60, 7, "--cat-wellbeing") + leaf(84, 36.5, -110, 7, "--cat-wellbeing") + leaf(94, 37.4, 70, 7, "--forest") + leaf(104, 38.6, -60, 6, "--forest") +
    loop("bob", bird(48, 32, "--accent"), { c: [48, 32], amt: .8, ms: 2200 }) + loop("bob", bird(70, 31.4, "--gold", true), { c: [70, 31.4], amt: .8, ms: 2200, delay: 1100 }) +
    loop("twinkle", `<circle cx="56" cy="20" r="1.3" fill="var(--accent)"/>`, { c: [56, 20], amt: .15, ms: 1800 }) +
    loop("twinkle", `<circle cx="60" cy="16.5" r="1.7" fill="var(--accent)"/>`, { c: [60, 16.5], amt: .15, ms: 1800, delay: 300 }) +
    loop("twinkle", `<circle cx="65" cy="13.5" r="2.1" fill="var(--gold)"/>`, { c: [65, 13.5], amt: .15, ms: 1800, delay: 600 })),
  // Crews, empty: three cypresses standing together.
  crews: () => isle({ trees: [["cypress", 50, 20], ["cypress", 58, 25], ["cypress", 66, 19], ["bush", 34, 2.4], ["bush", 84, 2.6]], flowers: [28, 42, 76, 92], sun: [98, 14, 6] }),
  // Map, nothing here: a big blue pin planted in the island.
  map: () => isle({ trees: [["cypress", 30, 16], ["olive", 88, .9]], flowers: [44, 76] },
    `<ellipse cx="60" cy="40.6" rx="5" ry="1.4" fill="var(--forest)"/>` + loop("bob", `<path d="M60 40c-6.2-7.4-9.4-11.6-9.4-16a9.4 9.4 0 0 1 18.8 0c0 4.4-3.2 8.6-9.4 16z" fill="var(--accent)"/><circle cx="60" cy="24" r="3.6" fill="var(--bg)"/>`, { c: [60, 30], amt: 1.4, ms: 2400 })),
  // Loading: the sun coming up over a low run of the Wall's stones.
  loading: () => open(loop("bob", `<circle cx="60" cy="40" r="16" fill="var(--gold)" opacity=".85"/>` +
    [0, 1, 2, 3, 4, 5, 6].map(i => { const a = Math.PI * (1 + i / 6); return `<path d="M${n(60 + Math.cos(a) * 20)} ${n(40 + Math.sin(a) * 20)}L${n(60 + Math.cos(a) * 25)} ${n(40 + Math.sin(a) * 25)}" stroke="var(--gold)" stroke-width="1.6" stroke-linecap="round"/>`; }).join(""), { c: [60, 40], amt: 2.4, ms: 2600 }) +
    stones(38, 3, 8.6)),
  // Server down: the light rail parked and resting, "z"s floating up.
  serverDown: () => open(hills +
    `<path d="M6 51.5h108" stroke="var(--bark)" stroke-width="1.2"/>` +
    `<path d="M28 50V33q0-5 5-5h50q7 0 9 7l2 15z" fill="var(--accent)"/><path d="M34 32.5h12v8H34zM50 32.5h12v8H50zM66 32.5h12v8H66z" fill="var(--sky)"/>` +
    `<path d="M82 32.5h5q3 0 4 3l1 5h-10z" fill="var(--sky)"/><path d="M28 45h66" stroke="var(--bg)" stroke-width="1.2" opacity=".7"/>` +
    `<circle cx="40" cy="51" r="2.6" fill="var(--bark)"/><circle cx="80" cy="51" r="2.6" fill="var(--bark)"/><path d="M56 28l4-6h4" stroke="var(--bark)" stroke-width=".8" fill="none"/>` +
    [[96, 18, 3.4], [102, 11, 4.2], [109, 3, 5]].map(([x, y, w], i) => loop("twinkle", `<path d="M${x} ${y}h${w}l-${w} ${w}h${w}" stroke="var(--gold)" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="${n(w * .32)}"/>`, { c: [x + w / 2, y + w / 2], amt: .1, ms: 2400, delay: i * 500 })).join("")),
  // Guest gate: a stone wall with an arch and its gate swung open.
  guestGate: () => open(hills + stones(18, 4, 8.4) +
    `<path d="M47 52V30a13 13 0 0 1 26 0v22z" fill="var(--sky)"/>` + loop("sway", `<path d="M73 52V30.5l12-4V49z" fill="var(--bark)"/><path d="M76 31v16M80 29.6v16.6" stroke="var(--stone-deep)" stroke-width=".8"/>`, { c: [73, 41], amt: 5, ms: 3200 }) +
    `<path d="M52 52q8-6 16 0" fill="var(--cat-wellbeing)"/>${loop("pulse", spark(60, 26, 2.4), { c: [60, 26], amt: .3, ms: 2000 })}`),
  // Profile, nothing filled in yet: an easel on the island holding a blank canvas with one blue spark.
  profileEmpty: () => isle({ trees: [["olive", 34, 1.05], ["cypress", 84, 20], ["cypress", 90, 14]], flowers: [46, 72], sun: [100, 12, 6] },
    `<path d="M55 41l4-17M65 41l-4-17M60 40l0-14" stroke="var(--bark)" stroke-width="1" stroke-linecap="round"/>` +
    `<rect x="51.5" y="17" width="17" height="13" rx="1.6" fill="var(--bg)" stroke="var(--bark)" stroke-width="1.2"/>${loop("pulse", spark(60, 23.5, 2.6, "var(--accent)"), { c: [60, 23.5], amt: .3, ms: 2000 })}`),
  // Reviews, none yet: an olive branch whose olives are gold stars.
  reviews: () => open(`<path d="M10 46C40 30 74 26 110 20" stroke="var(--bark)" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    [[24, 40, -60], [40, 33, 120], [58, 29, -70], [76, 25.5, 110], [94, 22.6, -65]].map(([x, y, a], i) => leaf(x, y, a, 9, i % 2 ? "--forest" : "--cat-wellbeing")).join("") +
    [[32, 44], [50, 39], [68, 35], [86, 31]].map(([x, y], i) => loop("pulse", `<path d="M${x} ${y - 4.6}l1.4 2.9 3.2.5-2.3 2.3.5 3.2-2.8-1.5-2.8 1.5.5-3.2-2.3-2.3 3.2-.5z" fill="var(--gold)"/>`, { c: [x, y - 1.4], amt: .2, ms: 2400, delay: i * 350 })).join("")),
  // A chat with no messages: a paper plane over the hills, its path dashed behind it.
  chatEmpty: () => open(hills + `<path d="M12 40C30 18 50 40 70 24" stroke="var(--accent)" stroke-width="1" stroke-dasharray="2.4 2.4" fill="none"/>` +
    loop("bob", `<path d="M70 24l22-12-10 20-4-6z" fill="var(--accent)"/><path d="M78 26l14-14-12 9.4z" fill="var(--sky)"/>`, { c: [81, 22], amt: 1.6, ms: 2600 }) + `${tw(98, 28, 1.8)}${tw(50, 14, 1.3, 1)}`),
  // A crew with nothing planned: a picnic blanket on the island, a basket on it.
  crewEmpty: () => isle({ trees: [["olive", 30, 1.1], ["cypress", 92, 18]], flowers: [46, 80] },
    `<path d="M46 43.5l26-1.6 8 4.4-27 1.8z" fill="var(--accent)"/><path d="M52.5 43.1l7.6 4.6M59 42.7l7.8 4.6M65.5 42.3l7.8 4.4M48 45l29-2M51 46.6l28-1.8" stroke="var(--bg)" stroke-width=".9" opacity=".75"/>` +
    `<path d="M60 40.6h9l-1 3.2h-7z" fill="var(--bark)"/><path d="M61.5 40.6c0-3 6-3 6 0" stroke="var(--bark)" stroke-width=".8" fill="none"/>`),
  // Achievement: a gold sun with long rays, for the badge to sit on.
  achievement: () => open(`<circle cx="60" cy="32" r="14" fill="var(--gold)"/>` +
    loop("spin", Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<path d="M${n(60 + Math.cos(a) * 18)} ${n(32 + Math.sin(a) * 18)}L${n(60 + Math.cos(a) * (i % 2 ? 23 : 27))} ${n(32 + Math.sin(a) * (i % 2 ? 23 : 27))}" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"/>`; }).join(""), { c: [60, 32], ms: 16000 }) +
    tw(22, 18, 3) + tw(98, 16, 2.4, 1) + tw(30, 48, 1.8, 2) + tw(92, 50, 2.2, 3)),
  // First save: a blue heart balloon rising off the island on a string.
  firstSave: () => isle({ trees: [["olive", 36, 1], ["cypress", 86, 19]], flowers: [50, 74] },
    loop("sway", `<path d="M62 41C58 34 66 28 62 20" stroke="var(--bark)" stroke-width=".6" fill="none"/>${heart(62, 13, 1.7)}<path d="M60.6 19.6l1.4 1.6 1.4-1.6z" fill="var(--accent)"/>`, { c: [62, 41], amt: 5, ms: 3200 }) + `${tw(76, 10, 1.8)}${tw(48, 16, 1.4, 1)}`),
  // Questionnaire done: the last island, with bursts of leaves going off over it.
  quizDone: () => isle(QUIZ_ISLES[5],
    [[38, 14], [62, 8], [86, 15]].map(([x, y], j) => loop("pulse", Array.from({ length: 8 }, (_, i) => leaf(x, y, i * 45, 5, (i + j) % 2 ? "--forest" : "--cat-wellbeing")).join("") + `<circle cx="${x}" cy="${y}" r="1.2" fill="var(--gold)"/>`, { c: [x, y], amt: .18, ms: 2200, delay: j * 500 })).join("")),
  // Welcome back: two birds flying home to the island, a big blue heart waiting over the olive tree.
  missedYou: () => isle({ trees: [["olive", 34, 1.15], ["cypress", 88, 18]], flowers: [24, 52, 70, 96] },
    loop("pulse", `${heart(62, 15, 2.1)}${heart(62, 15, 1.1, "var(--bg)")}${heart(62, 15, .55)}`, { c: [62, 13], amt: .1, ms: 1600 }) +
    `${tw(80, 9, 2)}${tw(46, 8, 1.5, 1)}${tw(52, 26, 1.1, 2)}${tw(74, 25, 1.3, 3)}` +
    loop("bob", bird(100, 14, "--cat-stage", true), { c: [100, 14], amt: 1.2, ms: 2200 }) + loop("bob", bird(18, 18, "--gold"), { c: [18, 18], amt: 1.2, ms: 2200, delay: 1100 })),
  // New crew: cypresses with small flags in the crew colours on top.
  crewMade: () => isle({ trees: [["cypress", 44, 20], ["cypress", 54, 25], ["cypress", 64, 21], ["cypress", 74, 17]], flowers: [30, 86, 94] },
    [[44, 20, "--accent"], [54, 25, "--gold"], [64, 21, "--cat-stage"], [74, 17, "--cat-jobs"]].map(([x, h, c]) => {
      const top = 40 - (h as number) - 1.4;
      return `<path d="M${x} ${n(top)}v-5" stroke="var(--bark)" stroke-width=".55"/>` + loop("sway", `<path d="M${x} ${n(top - 5)}l5 1.4-5 1.6z" fill="var(${c})"/>`, { c: [x as number, n(top - 3.5)], amt: 8, ms: 1800, delay: (x as number) * 37 % 900 });
    }).join("")),
};

export const sceneSvg = (name: string) => (SCENES[name] || SCENES.noResults)();
