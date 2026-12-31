// Pure helpers ported from the legacy app. They take the language dict `t`
// (or the lang code) so React components re-render with the language.
import { STRINGS, type Lang, type Dict } from "./strings";

export const LOCALE_TAG: Record<Lang, string> = { he: "he-IL", ar: "ar-IL", en: "en-GB", ru: "ru-RU" };

export const CATEGORY_COLOR: Record<string, string> = {
  sport: "#0A8FBF", tech: "#1F5FA8", art: "#B8912A", music: "#8A5A1E",
  stage: "#9C3D54", nature: "#2E6B3A", volunteer: "#13817A", leadership: "#A07A1A",
  learning: "#00739A", gaming: "#3F5568", wellbeing: "#5E8C3A", jobs: "#C4571A"
};

// Control characters in scraped text render as empty boxes.
export const stripControl = (s: string) => s.replace(/\s*[\u0000-\u0009\u000B-\u001F\u007F]+\s*/g, " - ");

export function escHtml(s: any): string {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// The legacy app escaped activity text at the seam because everything went
// through innerHTML. React renders text nodes, which escape themselves, so here
// we only strip control characters. DO NOT HTML-escape as well: it would show
// "&amp;" literally. (Art SVG strings that interpolate activity text must still
// call escHtml themselves.)
export function cleanActivity(a: any) {
  const out: any = {};
  for (const [k, v] of Object.entries(a)) {
    out[k] = typeof v === "string" ? stripControl(v)
      : Array.isArray(v) ? v.map(x => typeof x === "string" ? stripControl(x) : x) : v;
  }
  return out;
}

export const hasCoords = (a: any) => typeof a.lat === "number" && typeof a.lng === "number";
/** The activity types stored in the database, in the order the filters list them. */
export const ACTIVITY_TYPES = ["club", "course", "workshop", "lecture", "event", "show", "camp", "tour", "competition", "other", "job", "volunteer"];
const AREA_HINTS = ["בית הכרם", "קריית היובל", "קריית מנחם", "תלפיות", "גבעת שאול", "רמת אשכול", "רמות", "גילה", "עין כרם", "מרכז העיר", "פסגת זאב", "הר חומה", "רחביה", "talpiot"];
/** An area (neighbourhood), never a street address: the stored neighbourhood, else one named inside the venue text. */
export const placeOf = (a: any) => {
  if (a.neighborhood) return a.neighborhood;
  const loc = String(a.location_name || "");
  return AREA_HINTS.find(h => loc.includes(h)) || "";
};

export function kindLabel(a: any, t: Dict) {
  const typed = (t as any).kindTypes?.[a.activity_type];
  if (typed) return typed;
  if (a.item_kind === "event") return t.kindEvent;
  if (a.item_kind === "activity" && a.schedule_type === "recurring") return t.kindClub;
  return t.kindActivity;
}

/** The stored activity type, used by the filters. */
export function detailKind(a: any): string { return a.activity_type || layoutKind(a); }

/** How a detail screen lays out its facts and call to action. */
export function layoutKind(a: any): "event" | "club" | "activity" {
  if (a.item_kind === "event") return "event";
  if (a.schedule_type === "recurring") return "club";
  return "activity";
}

/** A date, or a full timestamp, in words; "" when it is missing or unreadable, because Intl throws on those and that blanks the whole app. */
export function fmtDate(iso: string | null | undefined, lang: Lang) {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(LOCALE_TAG[lang] || "he-IL", { day: "numeric", month: "long", year: "numeric" }).format(d);
}

// An unknown time is left out, never shown as "00:00".
export function fmtTimeRange(a: any, t: Dict) {
  if (!a.start_time) return "";
  return a.end_time ? `${a.start_time.slice(0, 5)}–${a.end_time.slice(0, 5)}` : t.startsAt(a.start_time.slice(0, 5));
}

export function whenText(a: any, lang: Lang) {
  const t = STRINGS[lang];
  if (a.schedule_type === "recurring") {
    const days = (a.recurrence_days || []).map((d: number) => t.days[d]).join(", ");
    if (!days) return { main: t.scheduleAtOrganizer, sub: fmtTimeRange(a, t) };
    return { main: t.weeklyOn(days), sub: [fmtTimeRange(a, t), a.end_date ? "" : t.noEndDate].filter(Boolean).join(" · ") };
  }
  const start = fmtDate(a.start_date, lang);
  if (!start) return { main: t.scheduleAtOrganizer, sub: fmtTimeRange(a, t) }; // published without a date
  const end = a.end_date !== a.start_date ? fmtDate(a.end_date, lang) : "";
  return { main: end ? `${start} – ${end}` : start, sub: fmtTimeRange(a, t) };
}

export function ageText(a: any, t: Dict) {
  if (a.age_min == null && a.age_max == null) return t.allAges;
  if (a.age_min != null && a.age_max != null) return t.ageRangeText(a.age_min, a.age_max);
  if (a.age_min != null) return t.ageFrom(a.age_min);
  return t.ageTo(a.age_max);
}

/** Jobs and volunteering have no price: nothing is shown, not even a dash. */
export const hasNoPrice = (a: any) => a.activity_type === "job" || a.activity_type === "volunteer";

export function priceText(a: any, t: Dict) {
  if (hasNoPrice(a)) return "";
  if (a.price == null) return t.priceNotPublished;
  if (a.price === 0) return t.free;
  const period = pricePeriodText(a, t);
  return `${a.price} ₪${period ? " · " + period : ""}`;
}

/** What the price covers ("למפגש", "לחצי שעה"…), or "" when the source does not say. */
export function pricePeriodText(a: any, t: Dict) {
  return ({ total: t.perTotal, per_session: t.perSession, monthly: t.perMonth, per_hour: t.perHour, per_half_hour: t.perHalfHour } as any)[a.price_period] || "";
}

// Price for cards and the dock: amount plus what it covers, when known.
export function priceCompact(a: any, t: Dict) {
  if (hasNoPrice(a)) return "";
  if (a.price == null) return "—";
  if (a.price === 0) return t.free;
  const period = pricePeriodText(a, t);
  return `${a.price} ₪${period ? " " + period : ""}`;
}

// Status outranks the kind: never invite registration for something full, cancelled or over.
export function ctaForKind(a: any, t: Dict): { href: string | null; label: string; icon: string | null; disabled: boolean; hidden?: boolean } {
  // Jobs and volunteering: a "details" button when there is a link, no button at all when there is none.
  if (hasNoPrice(a)) {
    const href = a.registration_url || null; // source_url is only the listing page (a booklet or jobs page), never the organizer's own site
    return href ? { href, label: t.ctaDetails, icon: "chevron", disabled: false } : { href: null, label: "", icon: null, disabled: true, hidden: true };
  }
  const blocked = ({ full: t.ctaFull, cancelled: t.ctaCancelled, ended: t.ctaEnded } as any)[a.status];
  if (blocked) return { href: null, label: blocked, icon: null, disabled: true };
  if (a.status === "postponed") {
    return a.source_url
      ? { href: a.source_url, label: t.ctaPostponed, icon: "chevron", disabled: false }
      : { href: null, label: t.ctaPostponed, icon: null, disabled: true };
  }
  const kind = layoutKind(a);
  const label = kind === "event" ? t.ctaTickets : kind === "club" ? t.ctaJoinClub : t.ctaRegister;
  const ic = kind === "event" ? "ticket" : null;
  if (a.registration_url) return { href: a.registration_url, label, icon: ic, disabled: false };
  if (a.source_url) return { href: a.source_url, label: t.moreInfoSource, icon: "chevron", disabled: false };
  return { href: null, label: t.registrationSoon, icon: null, disabled: true };
}

// Fact rows for the detail sheet: [icon, main, sub]. Only rows with a real value.
export function factRowsFor(a: any, lang: Lang): [string, string, string][] {
  const t = STRINGS[lang];
  const when = whenText(a, lang);
  const kind = layoutKind(a);
  const rows: [string, string, string][] = [];
  if (kind === "club") {
    rows.push(["repeat", when.main, when.sub]);
    if (a.start_date) rows.push(["calendar", t.startsOnLabel, fmtDate(a.start_date, lang) + (a.end_date ? " – " + fmtDate(a.end_date, lang) : " · " + t.noEndDate)]);
  } else if (kind === "event") {
    rows.push(["calendar", when.main, when.sub]);
    if (a.registration_deadline) rows.push(["clock", t.deadlineLabel, fmtDate(a.registration_deadline, lang)]);
  } else {
    rows.push(["calendar", when.main, when.sub]);
    if (a.sessions_count) rows.push(["repeat", t.sessionsLabel(a.sessions_count), ""]);
  }
  rows.push(["pin", a.location_name, [a.neighborhood, a.organization_name].filter(Boolean).join(" · ")]);
  rows.push(["age", ageText(a, t), a.is_accessible ? t.accessibleNote : ""]);
  const seats = seatsText(a, t);
  if (seats.main) rows.push(["users", seats.main, seats.sub]);
  rows.push(["coin", priceText(a, t), ""]);
  return rows.filter(r => r[1]);
}

/** Places taken / left, only from numbers the organizer published; nothing is guessed. */
export function seatsText(a: any, t: Dict): { main: string; sub: string } {
  if (hasNoPrice(a)) return { main: "", sub: "" };
  const n = a.participants_count, cap = a.capacity;
  const left = a.spots_left != null ? a.spots_left : cap != null && n != null ? Math.max(0, cap - n) : null;
  const people = n != null ? t.participantsText(n) : "";
  if (left === 0) return { main: t.ctaFull, sub: people };
  if (left != null && cap != null) return { main: t.spotsLeftText(left, cap), sub: people };
  if (left != null) return { main: t.spotsOnlyText(left), sub: people };
  return { main: people, sub: "" };
}

/** One short line for cards. */
export function seatsCompact(a: any, t: Dict) {
  const s = seatsText(a, t);
  return [s.main, s.sub].filter(Boolean).join(" · ");
}

export function activityTimestamp(a: any) {
  const t = new Date(`${a.start_date}T${a.start_time || "00:00:00"}`).getTime();
  return Number.isNaN(t) ? Infinity : t;
}

export function displayNameOf(u: any) {
  const d = u && typeof u.display_name === "string" ? u.display_name.trim() : "";
  return d || (u && u.username) || "";
}

// FSI/PDI isolate a Latin username inside an RTL sentence (see CLAUDE.md).
export const bidiIsolate = (s: string) => `⁨${s}⁩`;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const localISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
export const PASSWORD_CHARS_RE = /^[A-Za-z0-9!@#$%^&*()_+\-=.,?]*$/;
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9!@#$%^&*()_+\-=.,?]{6,20}$/;
/** A real address, for recovery only. The same rule is in supabase/functions/recover-account. */
export const EMAIL_RE = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:.]{2,}$/;

// The account's hidden e-mail (login looks up the stored one; this is signup only).
export function usernameToEmail(username: string) {
  const local = username.trim().toLowerCase().replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, c => `-x${c.codePointAt(0)!.toString(16)}-`).replace(/-+$/, "");
  return local + "@mahbaim.app";
}
