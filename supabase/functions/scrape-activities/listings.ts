// Parsers for the two listing kinds that are not activities: jobs and
// volunteering. Pure functions over text the scraper fetched — no network,
// no database, no model — so the same input always yields the same rows, and
// they can be run locally against a saved page.
//
// Each build*Row() applies that kind's required fields: an item missing one is
// skipped with the reason, and every other field is stored only when the
// source states it.

type Row = Record<string, unknown>;
export type Built = { row: Row } | { skip: string };

// Jobs and volunteering are rows of public.activities, told apart by
// activity_type ('job' / 'volunteer'). These are the activities columns that
// are NOT NULL and mean nothing for them, set once so every row has them.
const LISTING_DEFAULTS = {
  item_kind: "activity",
  schedule_type: "recurring",
  recurrence_freq: "none",
  attendance_mode: "onsite",
  registration_required: false,
  topics: [],
  short_description: null,
  image_url: null,
};

// ---------------------------------------------------------------- shared

const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{200B}\u{1F3FB}-\u{1F3FF}]/gu;
export const clean = (s: unknown) => {
  if (typeof s !== "string") return "";
  return s.replace(EMOJI, " ").replace(/[<>]/g, "").replace(/\\([*|_])/g, "$1").replace(/\s+/g, " ").trim();
};

export function decodeEntities(s: string) {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

// Israeli phone numbers as the pages write them: 050-9191509, 02-6403340,
// 0526993404 — and with the leading 0 dropped ("523162190"), which a mobile
// number never starts without. Returned as digits only, or null.
const PHONE_RE = /(?<!\d)(?:\+?972[-\s]?|0)?\d{1,2}[-\s]?\d{3}[-\s]?\d{4}(?!\d)/g;
export function normalizePhone(s: string): string | null {
  let d = s.replace(/\D/g, "");
  if (d.startsWith("972")) d = "0" + d.slice(3);
  if (d.length === 9 && d.startsWith("5")) d = "0" + d;
  return /^0(?:5\d{8}|[2-9]\d{7})$/.test(d) ? d : null;
}
export function phonesIn(s: string): string[] {
  return [...new Set([...s.matchAll(PHONE_RE)].map(m => normalizePhone(m[0])).filter((p): p is string => !!p))];
}
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const URL_RE = /https?:\/\/[^\s<>"'֐-׿]+/;

// Ages only where the text says ages ("גילאי 16+", "מגיל 16 ומעלה",
// "בגילאי 15-18"). Grades are left alone: on these pages they as often
// describe the children a volunteer will guide as the volunteer.
export function agesIn(s: string): [number | null, number | null] | null {
  const ok = (n: number) => n >= 5 && n <= 25;
  let m = s.match(/(?:גילאי|גיל|בני|בנות)\s*:?\s*(\d{1,2})\s*[-–]\s*(\d{1,2})(?!\d)/);
  if (m && ok(+m[1]) && ok(+m[2])) return [Math.min(+m[1], +m[2]), Math.max(+m[1], +m[2])];
  m = s.match(/(?:מגיל|גילאי|גיל)\s*:?\s*(\d{1,2})\s*(?:\+|ומעלה)/) || s.match(/מגיל\s*(\d{1,2})(?!\d)/);
  if (m && ok(+m[1])) return [+m[1], null];
  return null;
}

// ------------------------------------------------------------------ jobs
//
// The JLM SPARK jobs page, as Firecrawl's markdown, repeats one block per job:
//
//   - <business>
//   ## <post: "<business> מחפשת מוכרים/ות!">
//   - <location>            - עבודה במשמרות        (and sometimes "- 40 שקל")
//   – <condition> …          (free lines too: "שכר מתגמל", "שעות המשמרות: …")
//   - <contact name>
//   - <phone>

export type ParsedJob = { employer: string; headline: string; bullets: string[]; details: string[] };

export function parseJobsMarkdown(md: string): ParsedJob[] {
  const at = md.search(/^##\s*משרות\s*$/m);
  if (at < 0) return [];
  const lines = md.slice(at).split("\n").slice(1).map(l => l.trim());
  const starts: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^[-*]\s+\S/.test(lines[i])) continue;
    let j = i + 1;
    while (j < lines.length && !lines[j]) j++;
    if (lines[j]?.startsWith("## ")) starts.push(i);
  }
  return starts.map((s, k) => {
    const block = lines.slice(s, k + 1 < starts.length ? starts[k + 1] : lines.length);
    const h = block.findIndex(l => l.startsWith("## "));
    const rest = block.slice(h + 1).filter(Boolean);
    return {
      employer: clean(block[0].replace(/^[-*]\s+/, "")),
      headline: clean(block[h].replace(/^##\s*/, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")),
      bullets: rest.filter(l => /^[-*]\s+/.test(l)).map(l => clean(l.replace(/^[-*]\s+/, ""))),
      details: rest.filter(l => !/^[-*]\s+/.test(l)).map(l => clean(l.replace(/^[–\-•]\s*/, ""))).filter(Boolean),
    };
  });
}

const JOB_TYPES: [RegExp, string][] = [
  [/שליח/, "delivery"],
  [/טבח|עובד(?:י|ות)?\/?ות?\s*פס|קונדיטור|אופ(?:ה|ים|ות)|מטבח/, "kitchen"],
  [/ניקיון/, "cleaning"],
  [/מלצר|בריסטה|דלפק|פיצה|בורגר|גלידה|גלידרי|מרקים|חומוס|פסטה|מסעדה|מאפי/, "food_service"],
  [/מוכר|מכירות|קופאי|חנות|סניף|קניון/, "sales"],
  [/שירות לקוחות|מוקד/, "customer_service"],
  [/בייביסיטר|צהרון|מטפל|גן ילדים/, "childcare"],
  [/שיעורי|מורה פרטי|חונך/, "tutoring"],
  [/אירועים|הפקה/, "events"],
  [/משרד|מזכיר/, "office"],
];
export const jobType = (s: string) => JOB_TYPES.find(([re]) => re.test(s))?.[1] ?? "other";

export function buildJobRow(p: ParsedJob, ctx: { pageUrl: string; sourceName: string; sourcePage: string; now: string }): Built {
  const employer = p.employer;
  const headline = p.headline.replace(/[!.\s]+$/, "");
  let lastPhoneAt = -1;
  p.bullets.forEach((b, i) => { if (normalizePhone(b)) lastPhoneAt = i; });
  const phone = lastPhoneAt >= 0 ? normalizePhone(p.bullets[lastPhoneAt]) : null;
  const nameBullet = lastPhoneAt > 0 ? p.bullets[lastPhoneAt - 1] : "";
  const head = p.bullets.slice(0, lastPhoneAt > 0 ? lastPhoneAt - 1 : p.bullets.length);
  const employment = head.find(b => /^עבודה\s/.test(b)) ?? null;
  const payBullet = head.find(b => /שקל|₪|ש["״]ח/.test(b)) ?? null;
  const location = head.find(b => b !== employment && b !== payBullet && !normalizePhone(b)) ?? null;
  const all = [headline, ...p.details, ...head].join("\n");
  const ages = agesIn(all);
  const contactName = nameBullet && !normalizePhone(nameBullet) && nameBullet !== location && !/^(חנות|סניף|משרד)$/.test(nameBullet) ? nameBullet : null;

  // Required: business name, role description, location, ages, contact.
  if (!employer) return { skip: "no business name" };
  if (!headline) return { skip: "no role description" };
  if (!location || /ללא מיקום/.test(location)) return { skip: "no location" };
  if (!ages) return { skip: "no ages" };
  if (!phone) return { skip: "no contact" };

  const role = headline.match(/(?:מחפש(?:ת|ים|ות)?|דרוש(?:ים|ות|ה)?)\s+(.+)$/)?.[1]?.trim();
  const genericRole = !role || /^עובד(?:ים|ות)?(?:\/ות)?$/.test(role.replace(/\s/g, ""));
  const text = p.details.join("\n");
  const shifts = text.match(/(\d{1,2})\s*[-–]\s*(\d{1,2})\s*משמרות/) ;
  const minShifts = text.match(/(?:מינימום|לפחות)\s*(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?\s*משמרות/);
  const shiftLines = p.details.filter(l => /^\*|משמרת\s+\S+\s*:|^שעות המשמרות|משמרות\s+(?:בוקר|צהריים|ערב)/.test(l));
  const payLines = p.details.filter(l => /שכר|בונוס/.test(l));
  const wage = payBullet?.match(/(\d{2,3}(?:\.\d+)?)/);
  const lic = all.match(/רישיון\s+(?:ל)?(אופנוע|רכב|נהיגה)/);

  return {
    // A row of public.activities with activity_type 'job'.
    row: {
      ...LISTING_DEFAULTS,
      activity_type: "job",
      category: "jobs",
      title: genericRole ? employer : role,
      organization_name: employer,          // the business
      description: headline,                // the role, as the post words it
      location_name: location,
      age_min: ages[0],
      age_max: ages[1],
      contact_name: contactName,
      contact_phone: phone,
      subtype: jobType(`${headline} ${employer}`),
      employment_type: !employment ? null : /משמרות/.test(employment) ? "shifts" : /חלקית/.test(employment) ? "part_time"
        : /מלאה/.test(employment) ? "full_time" : /קיץ/.test(employment) ? "summer" : "other",
      requirements: p.details.filter(l => !shiftLines.includes(l) && !payLines.includes(l)).join("\n") || null,
      shifts_per_week_min: minShifts ? +minShifts[1] : shifts ? Math.min(+shifts[1], +shifts[2]) : null,
      shifts_per_week_max: minShifts?.[2] ? +minShifts[2] : shifts ? Math.max(+shifts[1], +shifts[2]) : null,
      shift_note: shiftLines.join("\n").replace(/^\*\s*/gm, "") || null,
      weekend_required: /(?:שישי|מוצ["״]ש|מוצאי שבת|סופ["״]ש)[^\n]*חובה|חובה[^\n]*(?:שישי|מוצ["״]ש|מוצאי שבת|סופ["״]ש)/.test(text) || null,
      license_required: lic ? lic[1] : null,
      immediate_start: /התחלה מיידית|להתחיל מיד/.test(all) || null,
      hourly_wage: wage && +wage[1] >= 25 && +wage[1] <= 200 ? +wage[1] : null,
      pay_note: [payBullet, ...payLines].filter(Boolean).join("\n") || null,
      status: "open",
      is_published: true,
      source_url: `${ctx.pageUrl}#${encodeURIComponent(`${employer} | ${headline}`)}`,
      source_name: ctx.sourceName,
      source_page: ctx.sourcePage,
      last_seen_at: ctx.now,
    },
  };
}

// --------------------------------------------------------- volunteering
//
// The booklet is a Canva design. With its grid view open, the page Firecrawl
// returns holds, for every page N:
//   • a thumbnail <button aria-label="Page N">. A HIDDEN page's thumbnail is
//     the only one that contains an <svg> (Canva's crossed-eye mark) — Canva
//     exposes no attribute for it — so that is the test.
//   • an accessibility group <div role="group" aria-label="Page N"> with the
//     page's text as <p style="font-size: …px">, one per paragraph.
//   • just before that group, the rendered page, whose <img> is the picture
//     on the page (usually the organization's logo).

export type BookletPage = { n: number; hidden: boolean; paras: { size: number; text: string }[]; image: string | null };

const QUALITY = ["screen_3x", "screen_2x", "screen", "thumbnail", "micro_thumbnail", "nano_thumbnail", "pico_thumbnail"];

export function parseBooklet(html: string): { pages: BookletPage[]; buttons: number; groups: number } {
  const groupRe = /<div\b[^>]*\brole="group"[^>]*\baria-label="(?:Page|דף) (\d+)"[^>]*>/g;
  const groups = [...html.matchAll(groupRe)].map(m => ({ n: +m[1], i: m.index! }));
  const buttons = [...html.matchAll(/<button\b[^>]*\baria-label="(?:Page|דף) (\d+)"[^>]*>/g)]
    .map(m => ({ n: +m[1], i: m.index!, end: html.indexOf("</button>", m.index!) }));
  const inButton = (i: number) => buttons.some(b => i > b.i && i < b.end);
  const imgs = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]*media\.canva\.com[^"]*)"/g)]
    .filter(m => !inButton(m.index!)).map(m => ({ i: m.index!, src: decodeEntities(m[1]) }));

  const pages = groups.map((g, k) => {
    const prev = k > 0 ? groups[k - 1].i : 0;
    const endA = html.indexOf('aria-label="Canvas content"', g.i);
    const endB = k + 1 < groups.length ? groups[k + 1].i : html.length;
    const seg = html.slice(g.i, endA > 0 && endA < endB ? endA : endB);
    // Only the accessibility paragraphs, whose whole style is the font size. The
    // rendered pages around them carry the same text in long styled <p>s, and
    // the next page's rendering sits inside this stretch of HTML.
    const paras = [...seg.matchAll(/<p\b[^>]*\bstyle="font-size:\s*([\d.]+)px;?"[^>]*>([\s\S]*?)<\/p>/g)].map(m => ({
      size: +m[1],
      text: clean(decodeEntities(m[2].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""))),
    })).filter(p => p.text);
    const b = buttons.find(x => x.n === g.n);
    const own = imgs.filter(im => im.i > prev && im.i < g.i)
      .sort((a, z) => rank(a.src) - rank(z.src));
    return { n: g.n, hidden: !!b && html.slice(b.i, b.end).includes("<svg"), paras, image: own[0]?.src ?? null };
  });
  return { pages, buttons: buttons.length, groups: groups.length };
}
function rank(src: string) {
  const q = src.match(/x-canva-quality=([a-z_0-9]+)/)?.[1] ?? "";
  const i = QUALITY.indexOf(q);
  return i < 0 ? QUALITY.length : i;
}

const CONTACTISH = /(?<!\d)0\d{1,2}-?\d{3}-?\d{4}|(?<!\d)5\d{8}(?!\d)|@|^(?:איש|אשת)\s+קשר|לפרטים|^טלפון|^קישור|^להצטרפות|^להרשמה/;
const SECTION_SIZE = 60; // section-divider pages set their heading at ~76px; content headings stay under 50

// Booklet section → kind of volunteering. Anything else is read from the words.
const SECTION_TYPES: [RegExp, string][] = [
  [/גיל שלישי/, "elderly"],
  [/צרכים מיוחדים/, "special_needs"],
  [/חונכות|ילדים ונוער/, "children_youth"],
  [/מנהיגות|תנועות|ארגוני נוער/, "leadership"],
  [/בריאות|רפוא/, "health"],
  [/בעלי חיים/, "animals"],
  [/סביבה|טבע/, "environment"],
];
const WORD_TYPES: [RegExp, string][] = [
  [/מוגבלו|צרכים מיוחדים|צמי["״]ד|נכי|שכלית|אוטיז/, "special_needs"],
  [/בית החולים|בית חולים|רפוא|מחלקת מיון|חדר מיון|סרטן|מד["״]א|חולים/, "health"],
  [/גיל שלישי|גיל הזהב|קשיש|אזרחים ותיקים|ותיקים|בית אבות|דיור מוגן|זיקנה/, "elderly"],
  [/בעלי חיים|חיות|סוסים|כלבים|צבאים/, "animals"],
  [/מזון|מארז|מטבח|ארוחות/, "food"],
  [/סביב|גינון|יער|טבע|ריצה|ספורט/, "environment"],
  [/מוסיק|תיאטרון|אמנות|קולנוע|סרט|תרבות|תערוכ/, "culture_arts"],
  [/מנהיגות|מועצת|הסברה|דיפלומטיה|תנועת נוער|תנועות נוער|ארגוני נוער/, "leadership"],
  [/משפחות|מילואים/, "families"],
  [/ילדים|חונכות|חניכים|צהרון|פעוטות|גן/, "children_youth"],
  [/ספרי|לימוד|שחמט|רובוטיקה|תכנות/, "education"],
  [/אירוע|הפקה|קהילה/, "community_events"],
];
export const volunteerType = (section: string | null, words: string) =>
  (section && SECTION_TYPES.find(([re]) => re.test(section))?.[1]) || WORD_TYPES.find(([re]) => re.test(words))?.[1] || "other";

type Para = { size: number; text: string };
export type BookletItem = {
  page: number; section: string | null; groupFriendly: boolean; image: string | null;
  heading: string | null; paras: Para[];
};

// Split the booklet into items. Section-divider pages (one huge heading, maybe
// a subtitle) are not items: they name the section of the pages after them.
// A page with two or more headings that each lead a paragraph ("מועצת
// התלמידים…", "ארגון LEAD", "תוכנית תבל…") holds that many programs.
export function bookletItems(pages: BookletPage[]): { items: BookletItem[]; hidden: number[]; sections: number[] } {
  const items: BookletItem[] = [];
  const hidden: number[] = [], sections: number[] = [];
  let section: string | null = null, groupFriendly = false;
  for (const p of pages) {
    if (p.hidden) { hidden.push(p.n); continue; }
    if (!p.paras.length) continue;
    if (Math.max(...p.paras.map(x => x.size)) >= SECTION_SIZE) {
      const big = p.paras.filter(x => x.size >= SECTION_SIZE).map(x => x.text).join(" ");
      const sub = p.paras.find(x => x.size < SECTION_SIZE && x.size >= 30 && x.text.length <= 50)?.text;
      section = sub ?? big;
      groupFriendly = /בית ספרית|כיתתית/.test(big);
      sections.push(p.n);
      continue;
    }
    const body = dominantSize(p.paras);
    const isHead = (x: Para) => x.size >= body * 1.04 && x.text.length <= 70 && !CONTACTISH.test(x.text);
    const heads = p.paras.map((x, i) => (isHead(x) && p.paras[i + 1] && !isHead(p.paras[i + 1]) ? i : -1)).filter(i => i >= 0);
    const cuts = heads.length >= 2 ? heads : [];
    if (!cuts.length) {
      const h = p.paras.findIndex(isHead);
      items.push({ page: p.n, section, groupFriendly, image: p.image, heading: h >= 0 ? p.paras[h].text : null, paras: p.paras.filter((_, i) => i !== h) });
      continue;
    }
    cuts.forEach((c, k) => {
      const from = k === 0 ? 0 : c;
      const to = k + 1 < cuts.length ? cuts[k + 1] : p.paras.length;
      items.push({ page: p.n, section, groupFriendly, image: p.image, heading: p.paras[c].text,
        paras: p.paras.slice(from, to).filter((_, i) => from + i !== c) });
    });
  }
  return { items, hidden, sections };
}
function dominantSize(paras: Para[]) {
  const by = new Map<number, number>();
  for (const x of paras) by.set(Math.round(x.size * 10) / 10, (by.get(Math.round(x.size * 10) / 10) ?? 0) + x.text.length);
  return [...by].sort((a, b) => b[1] - a[1])[0][0];
}

// The item's name: its heading; else the name the first sentence opens with
// ("גרעיני אודי הינם…", "עמותת “שכן טוב” מספקת…"); else a short first
// line; else the first clause of the first sentence. Words from the page only.
// Quotes come off only when they wrap the whole name ("”תבל”" → תבל); a name
// that merely ends in a quoted word (עמותת "מעבירים קדימה") keeps both.
const Q = `["“”'״׳‘’]`;
const unquote = (s: string) => {
  const t = s.replace(/^[.\-–•\s]+/, "").trim();
  return new RegExp(`^${Q}[^"“”'״׳‘’]+${Q}$`).test(t) ? t.slice(1, -1).trim() : t;
};
// `kind` says how sure the name is: heading / named (the text names it) are
// real names; short / sentence are the best the text offers when the name is
// only in the logo — those give way to the logo's name (see buildVolunteerRow).
export type TitleKind = "heading" | "named" | "short" | "org" | "sentence" | "none";
export function itemTitle(it: BookletItem): { title: string; organization: string | null; fromPara: number; kind: TitleKind } {
  if (it.heading) return { title: unquote(it.heading.replace(/[-–:.\s]+$/, "")), organization: orgName(it.heading), fromPara: -1, kind: "heading" };
  const idx = it.paras.findIndex(x => !CONTACTISH.test(x.text));
  if (idx < 0) return { title: "", organization: null, fromPara: -1, kind: "none" };
  const first = it.paras[idx].text.replace(/^[.\-–•\s]+/, "");
  const named = first.match(/^(.{2,40}?)\s+(?:הינם|הינו|הינה|היא|הוא|הם|מפעיל(?:ה|ים)?|מספק(?:ת|ים)?|מצילה)\s/);
  if (named && !/[,،]/.test(named[1])) return { title: unquote(named[1]), organization: orgName(named[1]), fromPara: -1, kind: "named" };
  if (first.length <= 45 && !/:\s*$/.test(first)) return { title: unquote(first.replace(/[-–.\s]+$/, "")), organization: orgName(first), fromPara: idx, kind: "short" };
  const org = orgName(first);
  if (org) return { title: org, organization: org, fromPara: -1, kind: "org" };
  // A first line that ends in a colon introduces a list ("…עם מגוון אוכלוסיות:");
  // the line itself says what the place is, the list after it does not.
  let t = first.split(/(?<=[.!?])\s|:\s/)[0].replace(/[.!?:\s]+$/, "");
  if (t.length > 80) t = t.split(/,\s*/)[0];
  if (t.length > 80) t = t.slice(0, 70).replace(/\s+\S*$/, "") + "…";
  return { title: unquote(t), organization: null, fromPara: -1, kind: "sentence" };
}

// The name written in a logo, from Firecrawl's OCR of the picture (markdown).
// The first line that reads as a name: mostly letters, 2–40 characters, not a
// link, a phone or an address. A slogan line under the name comes after it and
// is not taken. Returns null when the picture has no readable name (a stock
// photo, a drawing), so the text's own name stays.
export function logoName(md: string): { name: string | null; text: string } {
  const lines = md.split("\n")
    .map(l => clean(decodeEntities(l.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[#*_>`|~]+/g, " "))))
    .filter(l => l && /[א-תA-Za-z]/.test(l));
  const text = lines.join(" | ").slice(0, 300);
  for (const l of lines.slice(0, 4)) {
    const t = unquote(l.replace(/^[-–•.\s]+|[-–•.,:\s]+$/g, ""));
    const chars = t.replace(/\s/g, "");
    const letters = (chars.match(/[א-תA-Za-z]/g) ?? []).length;
    if (chars.length < 2 || t.length > 40 || letters < 2 || letters / chars.length < 0.7) continue;
    if (/https?:|www\.|@|\.co\b|\.org\b|\d{3}/i.test(t)) continue;
    return { name: t, text };
  }
  return { name: null, text };
}
function orgName(s: string): string | null {
  const m = s.match(/(?:^|\s)((?:עמותת|ארגון|עמותה)\s+(?:["“”'״][^"“”'״]{2,30}["“”'״]|[א-תA-Za-z][א-תA-Za-z"'״-]+(?:\s+(?!מפעיל|מספק|היא|הוא|הינ|פועל|עוסק|מצילה)[א-תA-Za-z][א-תA-Za-z"'״-]+){0,2}))/);
  return m ? m[1].trim() : null;
}

const DAY_NAMES: Record<string, number> = { "ראשון": 0, "שני": 1, "שלישי": 2, "רביעי": 3, "חמישי": 4, "שישי": 5, "שבת": 6 };
const SPAN = /(?<!\d)(\d{1,2})[:.](\d{2})\s*(?:[-–]|עד)\s*(\d{1,2})[:.](\d{2})(?!\d)/g;
const hhmm = (h: string, m: string) => `${h.padStart(2, "0")}:${m}`;

// ctx.logo: what Firecrawl's OCR read in the page's picture, when the page
// holds this one item only (a page listing three programs has one picture for
// all three, so it names none of them).
export function buildVolunteerRow(it: BookletItem, ctx: {
  sourceKey: string; sourceName: string; schoolYear: string | null; now: string;
  logo?: { name: string | null; text: string } | null;
}): Built {
  const t0 = itemTitle(it);
  const { fromPara } = t0;
  const logo = ctx.logo?.name ?? null;
  // The logo's name is the item's name unless the text itself names the item
  // (a heading, or "X הינו…"): then the text names the program and the logo the
  // organization behind it.
  const textNamesIt = t0.kind === "heading" || t0.kind === "named";
  const title = logo && !textNamesIt ? logo : t0.title;
  const organization = logo ?? t0.organization;
  const nameSource = logo && !textNamesIt ? "logo" : t0.kind === "heading" || t0.kind === "named" ? "heading" : "text";
  const paras = it.paras.filter((_, i) => i !== fromPara);
  const all = [it.heading ?? "", ...paras.map(p => p.text)].join("\n");

  // Required: the name.
  if (title.replace(/\s/g, "").length < 2) return { skip: "no name" };
  // A page that is only a name — no description and no way to reach anyone — is
  // a caption, not a placement.
  const contactParas = paras.filter(p => CONTACTISH.test(p.text) || phonesIn(p.text).length);
  const scheduleParas = paras.filter(p => /^(?:ימים ושעות|ימי הפעילות|תדירות)/.test(p.text));
  // "תפקיד המתנסה:" — on its own line, the role is the next paragraph.
  const roleIdx = paras.findIndex(p => /^תפקיד (?:המתנסה|המתנדב)/.test(p.text));
  const notDesc = new Set<number>();
  let youthRole: string | null = null;
  if (roleIdx >= 0) {
    const inline = paras[roleIdx].text.replace(/^תפקיד (?:המתנסה|המתנדב)\s*:?\s*/, "");
    notDesc.add(roleIdx);
    if (inline) youthRole = inline;
    else if (paras[roleIdx + 1]) { youthRole = paras[roleIdx + 1].text; notDesc.add(roleIdx + 1); }
  }
  const descParas = paras.filter((p, i) => !notDesc.has(i) && !contactParas.includes(p) && !scheduleParas.includes(p));
  const description = descParas.map(p => p.text.replace(/^[.\-–•\s]+/, "")).join("\n").slice(0, 1500) || null;
  const phones = phonesIn(all);
  if (!description && !phones.length && !EMAIL_RE.test(all)) return { skip: "name only" };

  // Contact: the first phone, and the name written before it on its line.
  const phoneLine = contactParas.find(p => phonesIn(p.text).length)?.text ?? "";
  const beforePhone = phoneLine.split(/(?<!\d)(?:\+?972|0)?\d{1,2}-?\d{3}-?\d{4}/)[0]
    .replace(/^(?:לפרטים(?:\s+ויצירת קשר)?|יצירת קשר|(?:איש|אשת)\s+קשר|טלפון)\s*[:\-–]?\s*/, "")
    .replace(/[\s:\-–,]+$/, "").replace(/^[\s:\-–]+/, "").trim();
  const contactName = beforePhone && beforePhone.length <= 30 && /[א-תA-Za-z]/.test(beforePhone) && !/\d/.test(beforePhone) ? beforePhone : null;

  // Hours only when the item gives one span; days only by full name, beside it.
  const spans = [...all.matchAll(SPAN)].filter(m => +m[1] < 24 && +m[3] < 24);
  const oneSpan = spans.length && new Set(spans.map(m => m.slice(1, 5).join(":"))).size === 1 ? spans[0] : null;
  const spanLine = oneSpan ? all.split("\n").find(l => l.includes(oneSpan[0])) ?? "" : "";
  const days = oneSpan ? [...new Set([...spanLine.matchAll(/(?<![א-ת])(?:יום\s+|ימי\s+|ב?)?(ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת)(?![א-ת])/g)].map(m => DAY_NAMES[m[1]]))].sort((a, b) => a - b) : [];
  let start = oneSpan ? hhmm(oneSpan[1], oneSpan[2]) : null, end = oneSpan ? hhmm(oneSpan[3], oneSpan[4]) : null;
  if (start && end && start > end) [start, end] = [end, start];

  const ages = agesIn(all);
  const email = all.match(EMAIL_RE)?.[0] ?? null;
  const url = all.match(URL_RE)?.[0]?.replace(/[.,)]+$/, "") ?? null;
  const freq = paras.find(p => /^תדירות/.test(p.text))?.text.replace(/^תדירות\s*:?\s*/, "") ?? null;
  const sched = scheduleParas.filter(p => !/^תדירות/.test(p.text)).map(p => p.text).join("\n") || null;

  return {
    // A row of public.activities with activity_type 'volunteer'.
    row: {
      ...LISTING_DEFAULTS,
      activity_type: "volunteer",
      category: "volunteer",
      attendance_mode: /מרחוק|מקוון/.test(`${it.section ?? ""}\n${all}`) ? "online" : "onsite",
      recurrence_freq: days.length ? "weekly" : "none",
      title,
      name_source: nameSource,
      // "" = the picture was read and holds no text; null = not read (yet).
      logo_text: ctx.logo ? ctx.logo.text : null,
      subtype: volunteerType(it.section, `${title}\n${all}`),
      description,
      youth_role: youthRole,
      organization_name: organization,
      location_name: null,                  // the booklet gives no place; contact the organization
      recurrence_days: days.length ? days : null,
      start_time: start,
      end_time: end,
      schedule_note: sched,
      frequency_note: freq,
      school_year: ctx.schoolYear,
      age_min: ages?.[0] ?? null,
      age_max: ages?.[1] ?? null,
      requires_commitment: /מחוי?בות/.test(all) || null,
      group_friendly: it.groupFriendly || /ככיתה|כקבוצה|קבוצות תלמידים/.test(all) || null,
      contact_name: contactName,
      contact_phone: phones[0] ?? null,
      contact_email: email,
      contact_note: contactParas.length > 1 || phones.length > 1 ? contactParas.map(p => p.text).join("\n") : null,
      registration_url: url,
      status: "open",
      // Published: the app handles a missing place, price and link (no price, no button).
      is_published: true,
      // Keyed on the name the TEXT gives, never the OCR'd one: OCR can read a
      // logo slightly differently from run to run, and a changed key would make
      // a new row and hide the old one (losing its id, favourites and reviews).
      source_url: `${ctx.sourceKey}#${encodeURIComponent(t0.title)}`,
      source_name: ctx.sourceName,
      source_page: ctx.sourceKey,
      source_section: it.section,
      source_slide: it.page,
      last_seen_at: ctx.now,
    },
  };
}

// --------------------------------------------------------------- activities

// Which kind of activity. In order: the title's own words, what the listing
// extraction said, how the description opens, the topics, and finally the
// schedule itself: a one-off is an event (a show on a stage), a recurring
// class with a start and an end is a course (a short intensive one is a camp),
// an open-ended weekly one is a club.
export type TypeHints = { topics?: string[]; category?: string; startDate?: string | null; endDate?: string | null; days?: number };

const DAY_MS = 86400000;
const spanDays = (a?: string | null, b?: string | null) =>
  a && b ? Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS) : null;

export function activityType(kind: string | undefined, title: string, oneOff: boolean, text = "", hints: TypeHints = {}): string {
  const t = titleType(title);
  if (t) return t;
  if (kind && ["club", "course", "workshop", "lecture", "event", "show", "camp", "tour", "competition"].includes(kind)) return kind;
  const d = titleType(text.trim().slice(0, 90));
  if (d) return d;
  const tp = titleType((hints.topics ?? []).join(" "));
  if (tp) return tp;
  // Series wording in the description: "8 meetings", "a cycle".
  if (/\d+\s*מפגשים|מחזור|קורס/.test(text)) return "course";
  if (oneOff) return hints.category === "stage" ? "show" : "event";
  const span = spanDays(hints.startDate, hints.endDate);
  if (span != null && span >= 0) {
    if (span <= 21 && (hints.days ?? 0) >= 3) return "camp";
    if (span <= 240) return "course";
  }
  return "club";
}

function titleType(title: string): string | null {
  if (/הרצא/.test(title)) return "lecture";
  if (/סדנ/.test(title)) return "workshop";
  if (/מופע|הופעה|הצגה|קונצרט/.test(title)) return "show";
  if (/מחנה|קייטנ/.test(title)) return "camp";
  if (/קורס/.test(title)) return "course";
  if (/סיור/.test(title)) return "tour";
  if (/תחרות|טורניר/.test(title)) return "competition";
  if (/חוג/.test(title)) return "club";
  return null;
}
