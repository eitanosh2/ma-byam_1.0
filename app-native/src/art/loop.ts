// Moving parts in the drawings (2026-12-11). A drawing marks a part that moves by wrapping it in loop(); the shared
// <Svg> component (components/shared/Svg.tsx) finds these groups, draws everything else as still layers in the
// same order, and moves each marked group with Animated, so the movement plays alike on web and on phones.
// A group turns or grows around its centre `c` (in the drawing's own coordinates); bob and drift move it by `amt`
// units, sway turns it by `amt` degrees, pulse grows it by `amt` (0.08 = 8%), twinkle fades it down to `amt` opacity.
// Marked groups must not be nested inside each other.
export type LoopKind = "sway" | "bob" | "drift" | "spin" | "pulse" | "twinkle";
export type LoopOpts = { c: [number, number]; amt?: number; ms?: number; delay?: number };

export const LOOP_DEFAULTS: Record<LoopKind, { amt: number; ms: number }> = {
  sway: { amt: 3, ms: 3600 },
  bob: { amt: 1.2, ms: 3000 },
  drift: { amt: 2.5, ms: 5200 },
  spin: { amt: 0, ms: 20000 },
  pulse: { amt: 0.08, ms: 2800 },
  twinkle: { amt: 0.25, ms: 2400 }
};

const r2 = (v: number) => +v.toFixed(2);
export function loop(kind: LoopKind, inner: string, o: LoopOpts) {
  const d = LOOP_DEFAULTS[kind];
  return `<g data-loop="${kind}" data-c="${r2(o.c[0])} ${r2(o.c[1])}" data-amt="${o.amt ?? d.amt}" data-ms="${o.ms ?? d.ms}" data-delay="${o.delay ?? 0}">${inner}</g>`;
}

export type LoopSpec = { kind: LoopKind; c: [number, number]; amt: number; ms: number; delay: number };
export type ArtPart = { still: string } | { loop: LoopSpec; inner: string };
export type ParsedArt = { viewBox: [number, number, number, number]; preserve?: string; parts: ArtPart[] };

const cache = new Map<string, ParsedArt | null>();

/** Splits a drawing into still runs and moving groups, in drawing order. Null when nothing in it moves. */
export function parseLoops(xml: string): ParsedArt | null {
  if (!xml.includes("data-loop=")) return null;
  const hit = cache.get(xml);
  if (hit !== undefined) return hit;
  const open = /^\s*<svg\b[^>]*>/.exec(xml);
  const vb = open && /viewBox="([^"]+)"/.exec(open[0]);
  if (!open || !vb) { cache.set(xml, null); return null; }
  const viewBox = vb[1].trim().split(/[\s,]+/).map(Number) as [number, number, number, number];
  const pa = /preserveAspectRatio="([^"]+)"/.exec(open[0]);
  const body = xml.slice(open[0].length).replace(/<\/svg>\s*$/, "");
  const parts: ArtPart[] = [];
  let at = 0;
  const pushStill = (s: string) => { if (s.trim()) parts.push({ still: s }); };
  for (;;) {
    const start = body.indexOf("<g data-loop=", at);
    if (start < 0) break;
    pushStill(body.slice(at, start));
    const head = body.slice(start, body.indexOf(">", start) + 1);
    // walk to the matching </g>, counting the groups opened inside it
    const tags = /<g[\s>]|<\/g>/g;
    tags.lastIndex = start + head.length;
    let depth = 1, end = body.length, m: RegExpExecArray | null;
    while ((m = tags.exec(body))) {
      if (m[0] === "</g>") { if (--depth === 0) { end = m.index; break; } }
      else if (!/^<g[^>]*\/>/.test(body.slice(m.index, body.indexOf(">", m.index) + 1))) depth++;
    }
    const attr = (k: string) => (new RegExp(`data-${k}="([^"]*)"`).exec(head) || [])[1] || "";
    const kind = attr("loop") as LoopKind;
    const [cx, cy] = attr("c").split(" ").map(Number);
    parts.push({ loop: { kind, c: [cx, cy], amt: Number(attr("amt")), ms: Number(attr("ms")) || LOOP_DEFAULTS[kind].ms, delay: Number(attr("delay")) || 0 }, inner: body.slice(start + head.length, end) });
    at = end + 4;
  }
  pushStill(body.slice(at));
  const out = { viewBox, preserve: pa?.[1], parts };
  if (cache.size > 200) cache.clear();
  cache.set(xml, out);
  return out;
}
