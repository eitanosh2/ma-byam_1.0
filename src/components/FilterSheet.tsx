import { S, useT, notify, pfActivities, pfPlaceList, pfToggle, pfSetRadius, pfClear, pfOrigin, MAP_RADII,
  requestLocation, dismissLocPrompt, showLocPrompt } from "@/lib/app";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Icon } from "@/components/shared/Svg";
import { Chip } from "@/components/home/Chip";
import { KIND_KEYS } from "@/components/home/PfBar";
import { CATEGORY_COLOR } from "@/lib/format";
import { fs } from "@/lib/home";

const mapBtn = "inline-flex items-center justify-center whitespace-nowrap rounded-full bg-primary px-4 py-[9px] font-display font-bold text-primary-foreground";
const mapBtnQuiet = "inline-flex items-center justify-center whitespace-nowrap rounded-full px-2.5 py-1.5 font-display font-bold text-ink-soft";

/** Why there is no distance filter yet (or what is wrong with the fix). Reused by the map. */
export function LocNote() {
  const t = useT();
  const st = S.locStatus;
  const text = st === "denied" ? t.locDenied : st === "asking" ? t.locAsking : st === "unavailable" ? t.locUnavailable : t.locNeededForRadius;
  const btn = st === "unavailable" ? [t.locRetry] : st === "idle" || st === "granted" ? [t.locAllow] : null;
  return (
    <p style={fs(13)} className="m-0 flex items-center gap-2.5 rounded-[14px] border-[1.5px] bg-card px-3 py-2.5 text-ink-soft">
      <Icon name="pin" className="size-[22px] text-primary" /><span className="flex-1">{text}</span>
      {btn && <button type="button" style={fs(13)} className={mapBtn} onClick={requestLocation}>{btn[0]}</button>}
    </p>
  );
}

function DistSection() {
  const t = useT();
  const pf = S.pf;
  return (
    <>
      {S.userLoc && pf.anchor && (
        <div className="flex flex-wrap gap-2">
          <Chip on={pf.originMode === "me"} label={t.mapFromMe} onClick={() => { pf.originMode = "me"; notify(); }} />
          <Chip on={pf.originMode === "anchor"} label={pf.anchor.label} onClick={() => { pf.originMode = "anchor"; notify(); }} />
        </div>
      )}
      {pfOrigin()
        ? <div className="flex flex-wrap gap-2">
            <Chip on={pf.radius === null} label={t.chipAll} onClick={() => pfSetRadius(null)} />
            {MAP_RADII.map(r => <Chip key={r} on={pf.radius === r} label={t.mapKm(r)} onClick={() => pfSetRadius(r)} />)}
          </div>
        : <LocNote />}
      {pf.anchor && <button type="button" style={fs(13)} className={mapBtnQuiet + " self-start"} onClick={() => { pf.anchor = null; pf.originMode = "me"; notify(); }}>{t.mapClearAddress}</button>}
    </>
  );
}

/** The shared filter sheet (interest, type, place, distance), driven by S.filterSheetOpen and S.pf. */
export default function FilterSheet() {
  const t = useT();
  const pf = S.pf;
  const close = () => { S.filterSheetOpen = false; notify(); };
  const sec = (title: string, body: React.ReactNode) => (
    <section className="flex flex-col gap-2.5">
      <h3 style={fs(14)} className="m-0 font-display font-extrabold text-ink-soft">{title}</h3>
      {body}
    </section>
  );
  return (
    <Sheet open={S.filterSheetOpen} onOpenChange={o => { if (!o) close(); }}>
      <SheetContent side="bottom" showCloseButton={false}
        className="z-[130] mx-auto max-h-[86dvh] w-full max-w-[430px] gap-0 rounded-t-3xl border-[1.5px] border-b-0 border-input bg-background p-0">
        <div className="flex items-center justify-between px-5 pb-2.5 pt-[18px]">
          <SheetTitle className="display display-md">{t.filterTitle}</SheetTitle>
          <SheetDescription className="sr-only">{t.filterTitle}</SheetDescription>
          <button type="button" onClick={close} aria-label={t.mapClose}
            className="grid size-[38px] place-items-center rounded-full border-[1.5px] border-input bg-card text-ink"><Icon name="x" className="size-[18px]" /></button>
        </div>
        <div className="flex flex-col gap-5 overflow-y-auto px-5 pb-3 pt-1">
          {sec(t.filterInterest, <div className="flex flex-wrap gap-2">{Object.keys(t.categories).map(c =>
            <Chip key={c} on={pf.cats.includes(c)} label={t.categories[c]} color={CATEGORY_COLOR[c]} onClick={() => pfToggle("cats", c)} />)}</div>)}
          {sec(t.filterKind, <div className="flex flex-wrap gap-2">{Object.keys(KIND_KEYS).map(k =>
            <Chip key={k} on={pf.kinds.includes(k)} label={t[KIND_KEYS[k]]} onClick={() => pfToggle("kinds", k)} />)}</div>)}
          {sec(t.filterPlace, <div className="flex flex-wrap gap-2">{pfPlaceList().map(p =>
            <Chip key={p} on={pf.places.includes(p)} label={p} onClick={() => pfToggle("places", p)} />)}</div>)}
          {sec(t.filterNear, <DistSection />)}
        </div>
        <div className="flex justify-between gap-2.5 border-t-[1.5px] px-5 pt-3" style={{ paddingBottom: "calc(16px + env(safe-area-inset-bottom))" }}>
          <button type="button" style={fs(13)} className={mapBtnQuiet} onClick={pfClear}>{t.filterClear}</button>
          <button type="button" style={fs(13)} className={mapBtn + " flex-1 !py-3"} onClick={close}>{t.filterShow(pfActivities().length)}</button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** The app's own soft prompt; the browser's permission dialog appears only after "allow". */
export function LocPrompt() {
  const t = useT();
  if (!showLocPrompt()) return null;
  const asking = S.locStatus === "asking";
  return (
    <div className="flex items-center gap-3 rounded-[18px] border-[1.5px] border-input bg-card px-3.5 py-3">
      <Icon name="pin" className="size-[26px] text-primary" />
      <p style={fs(13.5)} className="m-0 flex-1 leading-[1.35] text-ink-soft">{asking ? t.locAsking : t.locPromptText}</p>
      {!asking && (
        <div className="flex flex-col items-stretch gap-1">
          <button type="button" style={fs(13)} className={mapBtn} onClick={requestLocation}>{t.locAllow}</button>
          <button type="button" style={fs(13)} className={mapBtnQuiet} onClick={dismissLocPrompt}>{t.locLater}</button>
        </div>
      )}
    </div>
  );
}
