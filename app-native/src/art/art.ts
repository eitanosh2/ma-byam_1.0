// Flat drawn SVG art and the icon registry, ported verbatim from the legacy app.
// These return SVG/HTML *strings*; render them with <Svg html={...}/> (components/Svg.tsx).
/* eslint-disable */
import { escHtml } from "@/lib/format";

export const ART_PAPER = "#FFFFFF";
export const ICONS = {
  sparkle: '<path d="M12 3.6c.6 4.2 2.2 5.8 6.4 6.4-4.2.6-5.8 2.2-6.4 6.4-.6-4.2-2.2-5.8-6.4-6.4 4.2-.6 5.8-2.2 6.4-6.4z"/><path d="M18.4 15.6c.2 1.5.8 2.1 2.3 2.3-1.5.2-2.1.8-2.3 2.3-.2-1.5-.8-2.1-2.3-2.3 1.5-.2 2.1-.8 2.3-2.3z"/>',
  send: '<path d="M20.4 3.6 3.6 10.8l6.6 2.4 2.4 6.6z"/><path d="m10.2 13.2 4.8-4.8"/>',
  flag: '<path d="M6 21V4.2"/><path d="M6 4.8c4-2 7.2 2 11.4 0v8.4c-4.2 2-7.4-2-11.4 0"/>',
  calendar: '<rect x="3.2" y="5" width="17.6" height="16" rx="2.6"/><path d="M8 3v4M16 3v4M3.2 10h17.6"/>',
  // three joined dots; the dots are meant to be drawn filled (FillIcon with fill = stroke)
  share: '<path d="M6 12 18 5.5M6 12l12 6.5"/><circle cx="18" cy="5.5" r="3.2"/><circle cx="6" cy="12" r="3.2"/><circle cx="18" cy="18.5" r="3.2"/>',
  repeat: '<path d="M4 9.5A5.5 5.5 0 0 1 9.5 4h9M18.5 14.5A5.5 5.5 0 0 1 13 20H4"/><path d="M15.5 1.5 18.5 4l-3 2.5M8.5 17.5 5.5 20l3 2.5"/>',
  pin: '<path d="M12 21.2s-7-6.3-7-11.3a7 7 0 1 1 14 0c0 5-7 11.3-7 11.3z"/><circle cx="12" cy="9.9" r="2.6"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3.2 2"/>',
  users: '<circle cx="9.2" cy="8" r="3.4"/><path d="M2.8 20c0-3.7 2.9-6.1 6.4-6.1s6.4 2.4 6.4 6.1"/><path d="M16.4 4.9a3.2 3.2 0 0 1 0 6.2M18.2 14.4c2 .7 3 2.5 3 5.6"/>',
  // A heart: this app saves flyers, it does not pin them — ICONS.pin stays
  // location-only so the two never read as the same action.
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  bell: '<path d="M6.2 10.4a5.8 5.8 0 0 1 11.6 0c0 4 1.4 5.6 1.4 5.6H4.8s1.4-1.6 1.4-5.6z"/><path d="M9.8 19.2a2.4 2.4 0 0 0 4.4 0"/>',
  search: '<circle cx="11" cy="11" r="7.2"/><path d="m20.5 20.5-4.1-4.1"/>',
  chevron: '<path d="M14.5 6 8.8 12l5.7 6"/>',
  chevronBack: '<path d="M9.5 6l5.7 6-5.7 6"/>',
  ticket: '<path d="M3.4 8.4V6.2a1.4 1.4 0 0 1 1.4-1.4h14.4a1.4 1.4 0 0 1 1.4 1.4v2.2a3.6 3.6 0 0 0 0 7.2v2.2a1.4 1.4 0 0 1-1.4 1.4H4.8a1.4 1.4 0 0 1-1.4-1.4v-2.2a3.6 3.6 0 0 0 0-7.2z"/><path d="M12 8v1.8M12 13.2V15"/>',
  coin: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7v10M14.8 9.4c0-1.2-1.3-2-2.8-2s-2.8.8-2.8 2 1.3 2 2.8 2 2.8.9 2.8 2.1-1.3 2-2.8 2-2.8-.8-2.8-2"/>',
  age: '<circle cx="12" cy="8" r="3.6"/><path d="M5.2 20.4c0-3.8 3-6.2 6.8-6.2s6.8 2.4 6.8 6.2"/>',
  alert: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.8v5M12 15.8v.6"/>',
  check: '<path d="m5.5 12.8 4.2 4.2 8.8-9.6"/>',
  // A cog: eight flat-topped teeth around a hub, wide enough apart to stay
  // distinct at 20px.
  gear: '<path d="M10.11 4.95L10.66 2.49L13.34 2.49L13.89 4.95L15.65 5.68L17.78 4.33L19.67 6.22L18.32 8.35L19.05 10.11L21.51 10.66L21.51 13.34L19.05 13.89L18.32 15.65L19.67 17.78L17.78 19.67L15.65 18.32L13.89 19.05L13.34 21.51L10.66 21.51L10.11 19.05L8.35 18.32L6.22 19.67L4.33 17.78L5.68 15.65L4.95 13.89L2.49 13.34L2.49 10.66L4.95 10.11L5.68 8.35L4.33 6.22L6.22 4.33L8.35 5.68z"/><circle cx="12" cy="12" r="3.1"/>',
  pencil: '<path d="M4.4 19.6h3.4L19 8.4a2.2 2.2 0 0 0-3.1-3.1L4.7 16.5z"/><path d="M14.4 6.8l2.8 2.8"/>',
  lock: '<rect x="4.6" y="10.4" width="14.8" height="10.2" rx="2.4"/><path d="M8.4 10.4V7.8a3.6 3.6 0 0 1 7.2 0v2.6"/>',
  x: '<path d="M6.4 6.4l11.2 11.2M17.6 6.4L6.4 17.6"/>',
  // A chevron pointing down. The bare `chevron` is direction-dependent and
  // flips with the locale; a select caret must not.
  caretDown: '<path d="M6.4 9.6 12 15.2l5.6-5.6"/>',
  camera: '<path d="M3.4 8.6h3.3l1.5-2.6h7.6l1.5 2.6h3.3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H3.4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.6" r="3.9"/>',
  eye: '<path d="M2.2 12S5.9 5.8 12 5.8 21.8 12 21.8 12 18.1 18.2 12 18.2 2.2 12 2.2 12z"/><circle cx="12" cy="12" r="3.1"/>',
  eyeOff: '<path d="M4.2 4.2 19.8 19.8"/><path d="M9.6 9.7A3.1 3.1 0 0 0 12 15.1c.86 0 1.64-.35 2.2-.92"/><path d="M6.5 6.7C3.9 8.3 2.2 12 2.2 12s3.7 6.2 9.8 6.2c1.7 0 3.2-.48 4.5-1.2M17.9 15A13 13 0 0 0 21.8 12S18.1 5.8 12 5.8c-.83 0-1.6.11-2.33.31"/>',
  plus: '<path d="M12 5.6v12.8M5.6 12h12.8"/>',
  star: '<path d="M12 3.6l2.63 5.52 5.97.85-4.32 4.3 1.02 6.13L12 17.5l-5.3 2.9 1.02-6.13-4.32-4.3 5.97-.85z"/>',
  // Achievement marks. Drawn to the same 24-unit stroke grammar as the rest.
  trophy: '<path d="M7.4 4h9.2v4.6a4.6 4.6 0 0 1-9.2 0z"/><path d="M7.4 6H4.6a2.8 2.8 0 0 0 2.9 3.6M16.6 6h2.8a2.8 2.8 0 0 1-2.9 3.6M12 13.2v3.4M8.6 20.4h6.8M10 20.4l.5-3.8h3l.5 3.8"/>',
  clipboard: '<rect x="5.4" y="4.6" width="13.2" height="16.4" rx="2.2"/><path d="M9.2 4.6V3.4h5.6v1.2M8.8 11.2l2 2 4-4.2M8.8 17h6.4"/>',
  compass: '<circle cx="12" cy="12" r="8.6"/><path d="m15.6 8.4-2.4 4.8-4.8 2.4 2.4-4.8z"/>',
  exit: '<path d="M10.4 4.4H6.4a1.8 1.8 0 0 0-1.8 1.8v11.6a1.8 1.8 0 0 0 1.8 1.8h4"/><path d="m14.6 8 4 4-4 4M18.6 12H9.8"/>',
  layers: '<path d="m12 3.8 8.4 4.3L12 12.4 3.6 8.1z"/><path d="m3.6 12.1 8.4 4.3 8.4-4.3M3.6 16.1l8.4 4.3 8.4-4.3"/>',
  bolt: '<path d="M13.4 2.8 5.8 13.2h5.6l-.9 8 7.7-10.4h-5.7z"/>',
  hourglass: '<path d="M6.6 3.4h10.8M6.6 20.6h10.8M7.8 3.4c0 4.6 4.2 6.1 4.2 8.6s-4.2 4-4.2 8.6M16.2 3.4c0 4.6-4.2 6.1-4.2 8.6s4.2 4 4.2 8.6"/>',
  sort: '<path d="M4.4 6.6h15.2M7.2 12h9.6M10 17.4h4"/>',
  tag: '<path d="M3.8 12.4V4.8a1 1 0 0 1 1-1h7.6l7.8 7.8a1.4 1.4 0 0 1 0 2l-6.6 6.6a1.4 1.4 0 0 1-2 0z"/><circle cx="8.4" cy="8.4" r="1.6"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4 7 7M17 17l1.6 1.6M5.4 18.6 7 17M17 7l1.6-1.6"/>',
  userPlus: '<circle cx="9.6" cy="8" r="3.6"/><path d="M3 20.2c0-3.8 3-6.2 6.6-6.2s6.6 2.4 6.6 6.2M18.8 8.2v5.4M16.1 10.9h5.4"/>',
  door: '<path d="M3.6 21h16.8M6.2 21V3.8h11.6V21"/><path d="M6.2 3.8l6.6 2.6V21"/><path d="M10.6 12.4v.8"/>',
  orbit: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="8.6" stroke-dasharray="3.2 2.6"/>',
  hearts: '<path d="M9.4 18.4S3.8 14.9 3.8 10.9a3 3 0 0 1 5.6-1.6 3 3 0 0 1 5.6 1.6"/><path d="M15.6 20.6s-4.8-3-4.8-6.4a2.6 2.6 0 0 1 4.8-1.4 2.6 2.6 0 0 1 4.8 1.4c0 3.4-4.8 6.4-4.8 6.4z"/>',
  globe: '<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.6 2.4 3.8 5.4 3.8 8.6s-1.2 6.2-3.8 8.6c-2.6-2.4-3.8-5.4-3.8-8.6s1.2-6.2 3.8-8.6z"/>',
  user: '<circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20.4c0-4 3.2-6.6 7.2-6.6s7.2 2.6 7.2 6.6"/>',
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  filter: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>',
  chevronDown: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
  locate: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.6"/><path d="M12 2.4v3M12 18.6v3M2.4 12h3M18.6 12h3"/>'
};

export function icon(name, cls) {
  return `<svg class="ic ${cls || ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

// Everything rendered before reviews came from the hardcoded activity array or
// from format-constrained usernames. A review body is the first free text a
// stranger can put on someone else's screen, and it goes in through innerHTML
export function artSeed(id) {
  const s = String(id || "plate");
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) % 99991;
  return h;
}

export const CATEGORY_ART = {
  sport: () => `<circle cx="74" cy="24" r="30" fill="${ART_PAPER}" opacity=".92"/>
    <path d="M74 -6v60M44 24h60M56 4a42 42 0 0 0 36 40" stroke="#000" stroke-opacity=".22" stroke-width="3.4" fill="none"/>
    <path d="M4 62q24-30 58-16" stroke="#000" stroke-opacity=".3" stroke-width="8" fill="none" stroke-linecap="round"/>
    <circle cx="20" cy="52" r="11" fill="#000" fill-opacity=".24"/>`,
  tech: () => `<rect x="30" y="14" width="44" height="44" rx="5" fill="${ART_PAPER}" opacity=".92"/>
    <rect x="44" y="28" width="16" height="16" rx="2" fill="#000" fill-opacity=".3"/>
    <path d="M30 24H10M30 36H14M30 48H10M74 24h20M74 36h16M74 48h20M44 14V0M60 14V0M44 58v14M60 58v14" stroke="#000" stroke-opacity=".26" stroke-width="3" stroke-linecap="round"/>`,
  art: () => `<path d="M18 60q-10-32 16-44 30-14 44 10 12 22-14 32-28 12-46 2z" fill="${ART_PAPER}" opacity=".92"/>
    <circle cx="38" cy="28" r="8" fill="#000" fill-opacity=".3"/>
    <circle cx="62" cy="42" r="11" fill="#000" fill-opacity=".2"/>
    <path d="M86 4 62 32" stroke="#000" stroke-opacity=".3" stroke-width="6" stroke-linecap="round"/>`,
  music: () => `<g fill="${ART_PAPER}" opacity=".92">
      <rect x="14" y="30" width="8" height="16" rx="4"/><rect x="28" y="18" width="8" height="40" rx="4"/>
      <rect x="42" y="8" width="8" height="60" rx="4"/><rect x="56" y="22" width="8" height="32" rx="4"/>
      <rect x="70" y="14" width="8" height="48" rx="4"/><rect x="84" y="28" width="8" height="20" rx="4"/>
    </g>
    <circle cx="76" cy="52" r="15" fill="#000" fill-opacity=".26"/>`,
  stage: () => `<path d="M50 0 96 72H4z" fill="${ART_PAPER}" opacity=".9"/>
    <path d="M50 34a20 20 0 0 1 20 38H30a20 20 0 0 1 20-38z" fill="#000" fill-opacity=".28"/>
    <circle cx="50" cy="10" r="7" fill="#000" fill-opacity=".34"/>`,
  nature: () => `<circle cx="76" cy="18" r="14" fill="${ART_PAPER}" opacity=".92"/>
    <path d="M-4 72 34 22l26 34 14-18 30 34z" fill="${ART_PAPER}" opacity=".88"/>
    <path d="M34 22 60 56 46 72H8z" fill="#000" fill-opacity=".26"/>`,
  volunteer: () => `<path d="M50 66S22 48 22 30a14 14 0 0 1 28-6 14 14 0 0 1 28 6c0 18-28 36-28 36z" fill="${ART_PAPER}" opacity=".92"/>
    <circle cx="50" cy="34" r="10" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="3.4"/>
    <circle cx="50" cy="34" r="20" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="3.4"/>`,
  leadership: () => `<g fill="${ART_PAPER}" opacity=".92">
      <path d="M6 4h34l14 14-14 14H6z"/><path d="M30 24h34l14 14-14 14H30z"/>
    </g>
    <path d="M18 46h34l14 14-14 14H18z" fill="#000" fill-opacity=".26"/>`,
  learning: () => `<path d="M50 16 12 8v52l38 8z" fill="${ART_PAPER}" opacity=".92"/>
    <path d="M50 16 88 8v52l-38 8z" fill="${ART_PAPER}" opacity=".7"/>
    <path d="M50 16v52" stroke="#000" stroke-opacity=".34" stroke-width="4"/>
    <path d="M22 20l18 4M22 32l18 4M60 20l18 4M60 32l18 4" stroke="#000" stroke-opacity=".24" stroke-width="3" stroke-linecap="round"/>`,
  gaming: () => `<g fill="${ART_PAPER}" opacity=".92">
      <rect x="30" y="8" width="16" height="16"/><rect x="14" y="24" width="16" height="16"/>
      <rect x="30" y="24" width="16" height="16"/><rect x="46" y="24" width="16" height="16"/>
      <rect x="30" y="40" width="16" height="16"/>
    </g>
    <g fill="#000" fill-opacity=".28"><circle cx="76" cy="30" r="8"/><circle cx="90" cy="48" r="8"/><rect x="62" y="48" width="16" height="16"/></g>`,
  wellbeing: () => `<g fill="none" stroke="${ART_PAPER}" stroke-opacity=".92" stroke-width="5" stroke-linecap="round">
      <path d="M-4 20q26-16 52 0t56 0"/><path d="M-4 38q26-16 52 0t56 0"/><path d="M-4 56q26-16 52 0t56 0"/>
    </g>
    <circle cx="70" cy="36" r="16" fill="#000" fill-opacity=".24"/>`,
  jobs: () => `<rect x="16" y="26" width="68" height="40" rx="6" fill="${ART_PAPER}" opacity=".92"/>
    <path d="M38 26v-8a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v8" stroke="#000" stroke-opacity=".3" stroke-width="4" fill="none"/>
    <rect x="16" y="43" width="68" height="5" fill="#000" fill-opacity=".24"/>
    <rect x="44" y="39" width="12" height="13" rx="2.5" fill="#000" fill-opacity=".36"/>`
};

export function categoryArtSvg(a) {
  const seed = artSeed(a.id || a.title);
  const recipe = CATEGORY_ART[a.category] || CATEGORY_ART.stage;
  const dx = ((seed % 5) - 2) * 1.4;
  const dy = (((seed >> 3) % 5) - 2) * 1.4;
  const flip = (seed >> 6) % 2 ? ' transform="scale(-1,1) translate(-100,0)"' : "";
  const inner = recipe();
  // Flat: one clean pull of the shape, a soft gold disc behind it placed per
  // activity so two cards of the same category don't look identical.
  return `<svg viewBox="0 0 100 72" preserveAspectRatio="xMidYMid slice" role="presentation">
    <circle cx="${16 + (seed % 70)}" cy="${10 + ((seed >> 4) % 50)}" r="${16 + (seed % 9)}" fill="var(--gold)" opacity=".28"/>
    <g${flip}><g transform="translate(${dx},${dy})">${inner}</g></g>
  </svg>`;
}

export function plateArtHtml(a, cls) {
  if (a.image_url) {
    // The generated plate sits under the photo: a scraped image URL that 404s
    // or blocks hotlinking removes itself and leaves the plate, not a broken box.
    return `<div class="plate-art ${cls || ""}" data-cat="${a.category}">${categoryArtSvg(a)}<img src="${a.image_url}" alt="" loading="lazy" onerror="this.remove()"></div>`;
  }
  return `<div class="plate-art ${cls || ""}" data-cat="${a.category}">${categoryArtSvg(a)}</div>`;
}

// ---- Gate artwork. Two plates off the same press: the welcome sheet is
// three inks overprinted wet, the signup sheet is the flyer wall they end
// up on. Overprint is a real multiply on paper and a screen on black stock. ----
// The welcome plate: the Western Wall, in the manner of the login and signup
// plates. The Tower of David rises on the left and the Dome of the Rock on the
// right, with the gold sun between them; none of the three touches another
// or a tree. In front, two bands of grass — the forest one and a lighter,
// concave one — with three small stone houses on them. The Wall's courses are
// rounded stones, smaller above and large below, each course offset from the
// next, with plants hanging from a few joints. Drawn here from plain shapes.
export function welcomeArtSvg() {
  const TOP = 31;
  const courses = [3, 3, 3.2, 4.6, 4.8, 4.8, 5, 5]; // top to bottom
  let stones = "", y = TOP;
  courses.forEach((h, row) => {
    const big = h > 4;
    let x = -((row * 3.7) % 7), k = row * 5;
    while (x < 100) {
      // Uneven but fixed lengths, so the Wall is the same on every render.
      const len = (big ? 9 : 6) + ((k * 37) % 7) * (big ? 0.8 : 0.55);
      // Stones run past both edges and are cut by the frame, so the Wall reads
      // as continuing on either side rather than ending in a rounded stone.
      const x0 = x + .35, x1 = x + len - .35;
      stones += `<rect x="${x0.toFixed(2)}" y="${(y + .35).toFixed(2)}" width="${(x1 - x0).toFixed(2)}" height="${(h - .7).toFixed(2)}" rx="${big ? 1.1 : .8}"/>`;
      x += len; k++;
    }
    y += h;
  });
  const BOTTOM = y;
  // Plants growing out of the joints, hanging a little.
  const plant = (cx, cy, r) => `<path d="M${cx - r} ${cy}q${r} ${-r * 1.1} ${r * 2} 0q${-r * .3} ${r * 1.2} ${-r} ${r * 1.3}q${-r * .7} ${-r * .1} ${-r} ${-r * 1.3}z"/>`;
  // A small stone house standing on the grass: flat roof or a little dome, an
  // arched door and window. Outlined in the deeper stone so it stands off the
  // Wall behind it.
  const house = (x, w, h, base, dome) => `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" rx=".8" fill="var(--stone)" stroke="var(--stone-deep)" stroke-width=".8"/>` +
    (dome ? `<path d="M${x + w / 2 - 3.4} ${base - h}a3.4 3.1 0 0 1 6.8 0z" fill="var(--stone-deep)"/>` : "") +
    `<path d="M${x + w / 2 - 1.5} ${base}v-3.4a1.5 1.5 0 0 1 3 0v3.4z" fill="var(--ink)" opacity=".7"/>` +
    `<path d="M${x + w / 2 - 1} ${base - h + 4.2}v-1.6a1 1 0 0 1 2 0v1.6z" fill="var(--ink)" opacity=".55"/>`;
  return `<svg viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice" role="presentation">
    <rect width="100" height="80" fill="var(--art-ground)"/>
    <circle cx="44" cy="15" r="9" fill="var(--gold)" opacity=".55"/>
    <path d="M0 34Q22 23 46 28T100 25V40H0z" fill="var(--cat-wellbeing)" opacity=".55"/>

    <g fill="var(--stone)">
      <rect x="7" y="12" width="10" height="20"/>
      <rect x="9" y="7" width="6" height="6"/>
    </g>
    <rect x="6" y="16" width="12" height="1.8" fill="var(--stone-deep)"/>
    <path d="M9 7a3 3 0 0 1 6 0z" fill="var(--stone-deep)"/>
    <path d="M10.8 26v-3.4a1.2 1.2 0 0 1 2.4 0V26z" fill="var(--ink)" opacity=".55"/>

    <path d="M27 31c-2-6-1.4-13 2-17 3.4 4 4 11 2 17z" fill="var(--forest)"/>
    <ellipse cx="60" cy="29" rx="6" ry="4" fill="var(--forest)"/>

    <rect x="70" y="22" width="24" height="10" fill="var(--accent)"/>
    <rect x="75" y="17.5" width="14" height="5" fill="var(--accent)"/>
    <path d="M74 18a8 7.5 0 0 1 16 0z" fill="var(--gold)"/>
    <path d="M82 10.5v-2.5" stroke="var(--ink)" stroke-width=".6"/>
    ${[72.6, 77.6, 82.6, 87.6].map(x => `<rect x="${x}" y="24.6" width="2" height="3.4" rx="1" fill="var(--surface)"/>`).join("")}

    <path d="M0 ${TOP}H100V${BOTTOM.toFixed(2)}H0z" fill="var(--stone-deep)"/>
    <g fill="var(--stone)">${stones}</g>
    <g fill="var(--forest)">${plant(18, 34.6, 2)}${plant(47, 37.6, 1.8)}${plant(71, 34.6, 2.2)}${plant(33, 45.4, 1.7)}${plant(88, 50, 1.9)}</g>
    <g fill="var(--cat-wellbeing)">${plant(62, 40.8, 1.5)}${plant(9, 50.2, 1.5)}</g>

    <path d="M0 ${(BOTTOM - 2).toFixed(2)}Q28 ${(BOTTOM - 6).toFixed(2)} 54 ${(BOTTOM - 3).toFixed(2)}T100 ${(BOTTOM - 4).toFixed(2)}V80H0z" fill="var(--forest)"/>
    ${house(12, 10, 9, 70, false)}${house(43.5, 13, 11, 72, true)}${house(77, 10, 9, 69.5, false)}
    <path d="M0 68.5Q46 77 100 67.5V80H0z" fill="var(--cat-wellbeing)"/>

    <g stroke="var(--ink)" stroke-width=".9" fill="none" stroke-linecap="round">
      <path d="M56 10q1.6-1.6 3.2 0 1.6-1.6 3.2 0"/><path d="M63 6q1.3-1.3 2.6 0 1.3-1.3 2.6 0"/>
    </g>
  </svg>`;
}

// Profile banner: the same press, keyed off the username so every account
// gets its own overprint instead of one shared decorative strip.
export function bannerArtSvg(seedStr) {
  const seed = artSeed(seedStr);
  const inks = ["--accent", "--cat-tech", "--gold", "--forest", "--cat-gaming", "--cat-volunteer", "--cat-sport"];
  // Offset the second pick so the two inks can never land on the same colour —
  // two identical circles read as a rendering fault, not as a design.
  const a = inks[seed % inks.length];
  const b = inks[(seed % inks.length + 1 + (seed >> 3) % (inks.length - 1)) % inks.length];
  const ink = 'style="mix-blend-mode:var(--art-blend)"';
  return `<svg viewBox="0 0 100 34" preserveAspectRatio="xMidYMid slice" role="presentation">
    <rect width="100" height="34" fill="var(--art-ground)"/>
    <circle cx="${18 + (seed % 12)}" cy="${8 + (seed % 7)}" r="20" fill="var(${a})" ${ink}/>
    <circle cx="${68 + ((seed >> 2) % 14)}" cy="${24 - (seed % 9)}" r="17" fill="var(${b})" ${ink}/>
  </svg>`;
}

// A null banner_url is the normal state, not a missing asset: the generated
// risograph banner IS the default, so a new account never shows a blank strip.
export function bannerHtml(seedStr, bannerUrl) {
  if (bannerUrl) return `<img class="banner-img" src="${bannerUrl}" alt="">`;
  return bannerArtSvg(seedStr);
}

// The signup plate is Jerusalem too, but another corner of it: the windmill
// above Mishkenot Sha'ananim on a green hill, an olive tree and a low gold sun.
// Drawn here from plain shapes.
export function authArtSvg() {
  const blade = '<rect x="48.3" y="9" width="1.4" height="21" fill="var(--ink)"/><rect x="50" y="10" width="6.5" height="15" rx=".6" fill="var(--surface)" stroke="var(--ink)" stroke-width=".7"/><path d="M50 15h6.5M50 20h6.5" stroke="var(--ink)" stroke-width=".5"/>';
  return `<svg viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice" role="presentation">
    <rect width="100" height="80" fill="var(--art-ground)"/>
    <circle cx="78" cy="24" r="14" fill="var(--gold)" opacity=".55"/>
    <path d="M0 60Q22 46 46 54T100 50V80H0z" fill="var(--cat-wellbeing)" opacity=".55"/>
    <path d="M0 66Q30 56 56 63T100 60V80H0z" fill="var(--forest)"/>
    <path d="M41 63 44 31h10l3 32z" fill="var(--accent)"/>
    <path d="M42.5 31Q49 21 55.5 31z" fill="var(--ink)"/>
    <rect x="47" y="53" width="4" height="10" rx="2" fill="var(--art-ground)"/>
    <circle cx="49" cy="40" r="1.8" fill="var(--art-ground)"/>
    <g transform="rotate(18 49 30)">
      ${[0, 90, 180, 270].map(a => `<g transform="rotate(${a} 49 30)">${blade}</g>`).join("")}
    </g>
    <circle cx="49" cy="30" r="1.6" fill="var(--gold)"/>
    <rect x="80" y="52" width="2.4" height="12" fill="var(--ink)"/>
    <ellipse cx="81" cy="49" rx="9" ry="5.5" fill="var(--forest)"/>
    <ellipse cx="76" cy="51" rx="5" ry="3.5" fill="var(--cat-wellbeing)"/>
    <g stroke="var(--ink)" stroke-width=".9" fill="none" stroke-linecap="round">
      <path d="M18 18q2-2 4 0 2-2 4 0"/><path d="M28 12q1.5-1.5 3 0 1.5-1.5 3 0"/>
    </g>
  </svg>`;
}

// The login plate: Jerusalem's light rail passing stone houses with arched
// windows, two cypresses and a low gold sun. Drawn here from plain shapes.
export function loginArtSvg() {
  const house = (x, w, h) => `<rect x="${x}" y="${56 - h}" width="${w}" height="${h}" fill="var(--stone)"/>
    <path d="M${x + w / 2 - 3} ${56 - h + 14}v-4a3 3 0 0 1 6 0v4z" fill="var(--ink)" opacity=".55"/>`;
  return `<svg viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice" role="presentation">
    <rect width="100" height="80" fill="var(--art-ground)"/>
    <circle cx="24" cy="22" r="12" fill="var(--gold)" opacity=".55"/>
    ${house(4, 18, 26)}${house(24, 14, 34)}${house(62, 16, 30)}${house(80, 18, 24)}
    <path d="M49 56c-4-10-3-26 2-34 5 8 6 24 2 34z" fill="var(--forest)"/>
    <path d="M57 56c-3-8-2-20 2-27 4 7 5 19 2 27z" fill="var(--cat-wellbeing)"/>
    <path d="M0 40h100" stroke="var(--ink)" stroke-width=".6"/>
    <path d="M12 40v16M88 40v16" stroke="var(--ink)" stroke-width="1"/>
    <rect x="0" y="56" width="100" height="24" fill="var(--forest)" opacity=".22"/>
    <g>
      <path d="M14 47h58a6 6 0 0 1 6 6v8H14z" fill="var(--accent)"/>
      <path d="M44 47l6-7M50 40h6" stroke="var(--ink)" stroke-width=".8" fill="none"/>
      ${[18, 28, 38, 48, 58].map(x => `<rect x="${x}" y="50" width="7" height="5" rx="1" fill="var(--surface)"/>`).join("")}
      <rect x="68" y="50" width="6" height="5" rx="1" fill="var(--surface)"/>
      <circle cx="24" cy="62" r="2.2" fill="var(--ink)"/><circle cx="64" cy="62" r="2.2" fill="var(--ink)"/>
    </g>
    <path d="M0 64.5h100" stroke="var(--ink)" stroke-width="1.2"/>
  </svg>`;
}

export function achievementsArtSvg() {
  return `<svg viewBox="0 0 100 30" preserveAspectRatio="xMidYMid slice" role="presentation">
    <rect width="100" height="30" fill="var(--art-ground)"/>
    <circle cx="78" cy="11" r="6.5" fill="var(--gold)" opacity=".55"/>
    <path d="M0 21Q20 13 42 18T100 16V30H0z" fill="var(--cat-wellbeing)" opacity=".55"/>
    <path d="M13.6 25c-1.4-4.2-1-9.8 1.3-12.8 2.3 3 2.7 8.6 1.3 12.8z" fill="var(--forest)"/>
    <path d="M19.2 25.4c-1-3.4-.8-7.6 1.1-10 1.9 2.4 2.1 6.6 1.1 10z" fill="var(--cat-wellbeing)"/>
    <path d="M87.6 24.2c-1.2-3.6-.9-8.4 1.1-11 2 2.6 2.3 7.4 1.1 11z" fill="var(--forest)"/>
    <path d="M0 26Q30 21 58 25T100 23V30H0z" fill="var(--forest)"/>
    <g stroke="var(--ink)" stroke-width=".5" fill="none" stroke-linecap="round">
      <path d="M44 8q1.2-1.2 2.4 0 1.2-1.2 2.4 0"/><path d="M51 5q1-1 2 0 1-1 2 0"/>
    </g>
  </svg>`;
}

// An island of grass on a brown bed of earth, with olive trees, cypresses,
// bushes and flowers on it. The details page and every questionnaire step set
// their own trees on it: brown trunks and earth, green leaves, a muted gold
// sun or a few sparks. Drawn here from plain shapes.
export function isleArtSvg({ trees = [], flowers = [], sun = null, birds = [], post = null, sparks = [] }: { trees?: any[]; flowers?: any[]; sun?: any; birds?: any[]; post?: any; sparks?: any[] }) {
  const L = 14, R = 106, EDGE = 46, CREST = 38;
  const bez = (t, a, b, c, d) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
  // The grass line's height at x, so whatever stands on it touches it.
  const ground = x => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (bez(m, L, 30, 90, R) < x) lo = m; else hi = m; }
    return bez(lo, EDGE, CREST, CREST, EDGE);
  };
  const n = v => +v.toFixed(2);
  const olive = (x, k) => {
    const b = ground(x) + .4;
    const at = (dx, dy) => `${n(x + dx * k)} ${n(b - dy * k)}`;
    return `<path d="M${at(-.9, 0)}C${at(-.6, 2.6)} ${at(-1.5, 4)} ${at(-.7, 6.4)}L${at(.5, 6.4)}C${at(-.1, 4)} ${at(1.2, 2.6)} ${at(.9, 0)}z" fill="var(--bark)"/>` +
      `<path d="M${at(-.4, 4.6)}L${at(-3, 7.4)}M${at(.2, 5)}L${at(2.8, 7.6)}" stroke="var(--bark)" stroke-width="${n(.7 * k)}" stroke-linecap="round"/>` +
      `<g fill="var(--forest)"><ellipse cx="${n(x - 3.8 * k)}" cy="${n(b - 8.6 * k)}" rx="${n(4 * k)}" ry="${n(2.9 * k)}"/><ellipse cx="${n(x + 3.9 * k)}" cy="${n(b - 9 * k)}" rx="${n(4.2 * k)}" ry="${n(3 * k)}"/></g>` +
      `<g fill="var(--cat-wellbeing)"><ellipse cx="${n(x + .2 * k)}" cy="${n(b - 11.4 * k)}" rx="${n(4.8 * k)}" ry="${n(3.3 * k)}"/><ellipse cx="${n(x - 2.4 * k)}" cy="${n(b - 9.6 * k)}" rx="${n(3 * k)}" ry="${n(2.2 * k)}"/><ellipse cx="${n(x + 2.8 * k)}" cy="${n(b - 10 * k)}" rx="${n(3 * k)}" ry="${n(2.2 * k)}"/></g>`;
  };
  const cypress = (x, h) => {
    const b = ground(x) + .3;
    return `<rect x="${n(x - .45)}" y="${n(b - 1.6)}" width=".9" height="1.8" fill="var(--bark)"/>` +
      `<path d="M${n(x - 2)} ${n(b - 1.2)}C${n(x - 2.8)} ${n(b - h * .48)} ${n(x - 1.1)} ${n(b - h * .86)} ${n(x)} ${n(b - h)}C${n(x + 1.1)} ${n(b - h * .86)} ${n(x + 2.8)} ${n(b - h * .48)} ${n(x + 2)} ${n(b - 1.2)}z" fill="var(--forest)"/>`;
  };
  const bush = (x, rad) => `<path d="M${n(x - rad)} ${n(ground(x) + .3)}a${rad} ${n(rad * .8)} 0 0 1 ${n(2 * rad)} 0z" fill="var(--cat-wellbeing)"/>`;
  const flower = x => { const b = ground(x); return `<path d="M${n(x)} ${n(b)}v-2.2" stroke="var(--forest)" stroke-width=".45"/><circle cx="${n(x)}" cy="${n(b - 2.5)}" r=".85" fill="var(--gold)"/>`; };
  // A wooden signpost with two boards pointing different ways.
  const signpost = x => {
    const b = ground(x) + .3;
    return `<rect x="${n(x - .6)}" y="${n(b - 15)}" width="1.2" height="15" rx=".4" fill="var(--bark)"/>` +
      `<path d="M${n(x + .6)} ${n(b - 14)}h7.4l2 1.7-2 1.7h-7.4z" fill="var(--stone)" stroke="var(--bark)" stroke-width=".5" stroke-linejoin="round"/>` +
      `<path d="M${n(x - .6)} ${n(b - 10.2)}h-6.6l-2 1.6 2 1.6h6.6z" fill="var(--stone)" stroke="var(--bark)" stroke-width=".5" stroke-linejoin="round"/>` +
      `<path d="M${n(x + 2.2)} ${n(b - 12.3)}h4.4M${n(x - 2.4)} ${n(b - 8.6)}h-3.8" stroke="var(--bark)" stroke-width=".45" stroke-linecap="round" opacity=".7"/>`;
  };
  const spark = ([x, y, rad]) => `<path d="M${x} ${n(y - rad)}Q${x} ${y} ${n(x + rad)} ${y}Q${x} ${y} ${x} ${n(y + rad)}Q${x} ${y} ${n(x - rad)} ${y}Q${x} ${y} ${x} ${n(y - rad)}z" fill="var(--gold)"/>`;
  return `<svg viewBox="0 0 120 64" role="presentation">
    ${sun ? `<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="var(--gold)" opacity=".55"/>` : ""}
    ${sparks.map(spark).join("")}
    <path d="M${L} ${EDGE}C30 ${CREST} 90 ${CREST} ${R} ${EDGE}C98 55 75 61.5 60 61.5C45 61.5 22 55 ${L} ${EDGE}z" fill="var(--bark)"/>
    <g fill="var(--stone-deep)"><ellipse cx="40" cy="53" rx="3" ry="1.5"/><ellipse cx="70" cy="56" rx="2.4" ry="1.2"/><ellipse cx="56" cy="51.5" rx="1.6" ry=".9"/><ellipse cx="86" cy="51" rx="1.8" ry="1"/></g>
    <path d="M${L} ${EDGE}C30 ${CREST} 90 ${CREST} ${R} ${EDGE}C88 49.5 32 49.5 ${L} ${EDGE}z" fill="var(--forest)"/>
    <path d="M${L + 2} ${EDGE - .6}C30 ${CREST + .3} 90 ${CREST + .3} ${R - 2} ${EDGE - .6}C88 47 32 47 ${L + 2} ${EDGE - .6}z" fill="var(--cat-wellbeing)"/>
    ${post != null ? signpost(post) : ""}
    ${trees.map(([kind, x, v]) => kind === "olive" ? olive(x, v) : kind === "cypress" ? cypress(x, v) : bush(x, v)).join("")}
    ${flowers.map(flower).join("")}
    ${birds.length ? `<g stroke="var(--ink)" stroke-width=".55" fill="none" stroke-linecap="round">${birds.map(([x, y]) => `<path d="M${x} ${y}q1.1-1.1 2.2 0 1.1-1.1 2.2 0"/>`).join("")}</g>` : ""}
  </svg>`;
}

// Trees are [kind, x, size]: an olive's scale, a cypress's height, a bush's radius.
export const DETAILS_ISLE = { trees: [["cypress", 28, 17], ["olive", 44, 1.15], ["bush", 58, 3], ["cypress", 70, 23], ["cypress", 76, 16], ["olive", 91, .9]], flowers: [52, 63, 84], birds: [[20, 14], [27, 10]], sun: [96, 13, 7] };
// One per questionnaire screen: the opening (with a signpost), the four
// steps, and the end (with sparks).
export const QUIZ_ISLES = [
  { trees: [["cypress", 22, 18], ["olive", 36, 1.2], ["bush", 48, 2.6], ["cypress", 78, 24], ["cypress", 84, 17], ["bush", 95, 2.2]], post: 62, flowers: [44, 70, 90], birds: [[30, 12], [37, 8]], sun: [100, 13, 7] },
  { trees: [["olive", 40, 1.1], ["bush", 54, 2.8], ["cypress", 66, 21], ["cypress", 72, 15], ["bush", 84, 2.4]], flowers: [30, 60, 90] },
  { trees: [["cypress", 30, 16], ["cypress", 36, 22], ["olive", 56, 1.2], ["bush", 72, 2.6], ["cypress", 86, 18]], flowers: [46, 66, 95] },
  { trees: [["olive", 34, 1], ["olive", 54, 1.25], ["bush", 70, 2.4], ["cypress", 82, 20], ["cypress", 88, 14]], flowers: [44, 64, 96] },
  { trees: [["cypress", 26, 15], ["bush", 38, 2.6], ["olive", 54, 1.05], ["cypress", 72, 24], ["cypress", 78, 18], ["cypress", 84, 13]], flowers: [46, 62, 94] },
  { trees: [["cypress", 24, 18], ["olive", 40, 1.2], ["bush", 54, 2.6], ["olive", 70, 1], ["cypress", 86, 22], ["cypress", 92, 15]], flowers: [32, 48, 62, 78], birds: [[46, 10], [54, 6]], sparks: [[22, 14, 2], [66, 9, 1.6], [100, 20, 2.2], [84, 6, 1.4]] }
];

// An olive sprig — a brown stem with pairs of narrow leaves — beside a small
// section heading.
export function sprigSvg() {
  const leaf = (x, y, a, len, ink) => `<path d="M0 0q${len / 2} ${-len * .27} ${len} 0q${-len / 2} ${len * .27} ${-len} 0z" transform="translate(${x} ${y}) rotate(${a})" fill="var(${ink})"/>`;
  return `<svg class="sprig" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M3.5 17C7 13.5 11 9 16.5 3.5" stroke="var(--bark)" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    ${leaf(6.8, 13.6, -97, 5.4, "--forest")}${leaf(6.8, 13.6, 7, 5.4, "--cat-wellbeing")}
    ${leaf(9.9, 10.3, -96, 5.6, "--cat-wellbeing")}${leaf(9.9, 10.3, 6, 5.6, "--forest")}
    ${leaf(13.4, 6.7, -94, 4.8, "--forest")}${leaf(13.4, 6.7, 4, 4.8, "--cat-wellbeing")}
    ${leaf(16.3, 3.7, -45, 3.6, "--cat-wellbeing")}
  </svg>`;
}

// The details page closes on a small grove: a mound of grass that thins out
// at both ends, with a cypress pair, an olive tree and a bush on it.
export function groveArtSvg() {
  // The mound's top edge at x (a quadratic from 14 to 106 cresting at 16.75).
  const ground = x => { const t = (x - 14) / 92; return 21 - 17 * t * (1 - t) + .3; };
  const n = v => +v.toFixed(2);
  const cypress = (x, h) => { const b = ground(x); return `<rect x="${n(x - .4)}" y="${n(b - 1.4)}" width=".8" height="1.6" fill="var(--bark)"/><path d="M${n(x - 1.7)} ${n(b - 1)}C${n(x - 2.3)} ${n(b - h * .48)} ${n(x - .95)} ${n(b - h * .86)} ${n(x)} ${n(b - h)}C${n(x + .95)} ${n(b - h * .86)} ${n(x + 2.3)} ${n(b - h * .48)} ${n(x + 1.7)} ${n(b - 1)}z" fill="var(--forest)"/>`; };
  const olive = (x, k) => {
    const b = ground(x);
    return `<path d="M${n(x - .8 * k)} ${n(b)}C${n(x - .5 * k)} ${n(b - 2.6 * k)} ${n(x - 1.4 * k)} ${n(b - 4 * k)} ${n(x - .6 * k)} ${n(b - 6.4 * k)}H${n(x + .5 * k)}C${n(x - .1 * k)} ${n(b - 4 * k)} ${n(x + 1.1 * k)} ${n(b - 2.6 * k)} ${n(x + .8 * k)} ${n(b)}z" fill="var(--bark)"/>` +
      `<ellipse cx="${n(x - 3.4 * k)}" cy="${n(b - 8.6 * k)}" rx="${n(3.8 * k)}" ry="${n(2.8 * k)}" fill="var(--forest)"/><ellipse cx="${n(x + 3.5 * k)}" cy="${n(b - 9 * k)}" rx="${n(4 * k)}" ry="${n(2.9 * k)}" fill="var(--forest)"/>` +
      `<ellipse cx="${n(x)}" cy="${n(b - 11.2 * k)}" rx="${n(4.6 * k)}" ry="${n(3.2 * k)}" fill="var(--cat-wellbeing)"/>`;
  };
  return `<svg viewBox="0 0 120 24" role="presentation">
    <path d="M14 21Q60 19.6 106 21Q60 24 14 21z" fill="var(--forest)"/>
    <path d="M14 21Q60 12.5 106 21Q60 19.6 14 21z" fill="var(--cat-wellbeing)"/>
    ${cypress(36, 11)}${cypress(40.5, 8)}${olive(58, .8)}${cypress(78, 12.5)}
    <path d="M${n(86 - 2.4)} ${n(ground(86))}a2.4 1.9 0 0 1 4.8 0z" fill="var(--forest)"/>
    <g stroke="var(--ink)" stroke-width=".5" fill="none" stroke-linecap="round"><path d="M66 5.5q1-1 2 0 1-1 2 0"/><path d="M72 3q.8-.8 1.6 0 .8-.8 1.6 0"/></g>
  </svg>`;
}
