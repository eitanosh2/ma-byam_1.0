import { S, useT, notify, pfActive, pfPlaceList, pfToggle, go } from "@/lib/app";
import { Icon } from "@/components/shared/Svg";
import { fs } from "@/lib/home";
import { escHtml } from "@/lib/format";

export const KIND_KEYS: Record<string, string> = { club: "kindClub", event: "kindEvent", activity: "kindActivity" };

/** Filter button with the active-count badge (Home and Archive). */
export function FilterButton() {
  const t = useT();
  const n = pfActive();
  return (
    <button type="button" aria-label={t.filterBtn} aria-pressed={n > 0} onClick={() => { S.filterSheetOpen = true; notify(); }}
      className={`relative grid w-[54px] flex-none place-items-center rounded-2xl border-[1.5px] bg-card ${n ? "border-primary text-primary" : "border-border text-ink"}`}>
      <Icon name="filter" className="size-[22px]" />
      {n > 0 && <b className="absolute -start-1.5 -top-1.5 h-5 min-w-5 rounded-full bg-primary px-[5px] text-center font-display text-[11px] font-extrabold leading-5 text-primary-foreground">{n}</b>}
    </button>
  );
}

/** Row of the active filters; tap one to drop it. */
export function PfTags() {
  const t = useT();
  const pf = S.pf;
  const tags: [string, () => void][] = [];
  pf.cats.forEach(c => tags.push([t.categories[c] || c, () => pfToggle("cats", c)]));
  pf.kinds.forEach(k => tags.push([t[KIND_KEYS[k]], () => pfToggle("kinds", k)]));
  pf.places.forEach(p => tags.push([p, () => pfToggle("places", p)]));
  if (pf.radius != null) tags.push([`${t.mapKm(pf.radius)} · ${pf.originMode === "anchor" && pf.anchor ? pf.anchor.label : t.mapFromMe}`, () => { pf.radius = null; notify(); }]);
  if (!tags.length) return null;
  const clear = () => { pf.cats = []; pf.kinds = []; pf.places = []; pf.radius = null; notify(); };
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map(([label, rm], i) => (
        <button key={i} type="button" onClick={rm} style={fs(12.5)}
          className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-primary py-1.5 pe-2 ps-3 font-display font-bold text-primary">
          {label}<Icon name="x" className="size-3.5" />
        </button>
      ))}
      {tags.length > 1 && <button type="button" onClick={clear} style={fs(12.5)}
        className="inline-flex items-center rounded-full border-[1.5px] border-input px-3 py-1.5 font-display font-bold text-ink-soft">{t.filterClear}</button>}
    </div>
  );
}

export function MapButton() {
  const t = useT();
  const rtl = document.documentElement.dir === "rtl";
  return (
    <button type="button" onClick={() => go("map")}
      className="flex w-full items-center gap-3 rounded-2xl border-[1.5px] bg-card px-4 py-3 text-start text-ink">
      <Icon name="map" className="size-7 text-primary" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b style={fs(15)} className="font-display font-extrabold">{t.homeMapBtn}</b>
        <small style={fs(12.5)} className="text-ink-faint">{t.homeMapSub}</small>
      </span>
      <Icon name={rtl ? "chevron" : "chevronBack"} className="size-[18px] text-ink-faint" />
    </button>
  );
}
