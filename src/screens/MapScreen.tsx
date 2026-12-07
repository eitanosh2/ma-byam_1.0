import { useEffect, useRef, useState } from "react";
import type L from "leaflet";
import {
  S, useApp, L as getT, isRtl, back, openDetail, passesPF, pfActivities, pfActive, pfOrigin, pfPlaceList,
  pfToggle, pfSetRadius, pfClear, notify, requestLocation, distanceText, MAP_RADII, logUserEvent
} from "@/lib/app";
import { CATEGORY_COLOR, hasCoords, haversineKm, escHtml } from "@/lib/format";
import { ICONS } from "@/art/art";
import { Icon } from "@/components/shared/Svg";
import { LF, baseTiles, addUserDot, DEFAULT_CENTER } from "@/components/map/leaflet";
import { cn } from "@/lib/utils";

const KIND_KEYS: Record<string, string> = { club: "kindClub", event: "kindEvent", activity: "kindActivity" };

const chipCls = (on: boolean) => cn(
  "rounded-full border-[1.5px] px-3.5 py-1.5 font-display text-[13px] font-bold transition-colors",
  on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-ink hover:bg-secondary");

function Chip({ on, onClick, children, color }: { on: boolean; onClick: () => void; children: any; color?: string }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={chipCls(on)}
    style={on && color ? { background: color, borderColor: color } : undefined}>{children}</button>;
}

function MapBtn({ quiet, children, ...rest }: any) {
  return <button type="button" {...rest} className={cn("inline-flex items-center justify-center whitespace-nowrap rounded-full font-display text-[13px] font-bold",
    quiet ? "px-2.5 py-1.5 text-ink-soft" : "bg-primary px-4 py-2 text-primary-foreground")}>{children}</button>;
}

function MapNote({ text, btn }: { text: string; btn?: any }) {
  return (
    <p className="m-0 flex items-center gap-2.5 rounded-2xl border-[1.5px] bg-card px-3 py-2.5 text-[13px] text-ink-soft">
      <Icon name="pin" className="size-[22px] text-primary" /><span className="flex-1">{text}</span>{btn}
    </p>
  );
}

/** Distance section: origin (me / picked address), radius chips, or the "location needed" note. */
export function PfDistSection() {
  const t = getT();
  const pf = S.pf;
  return (
    <div className="flex flex-col gap-2.5">
      {S.userLoc && pf.anchor && (
        <div className="flex flex-wrap gap-2">
          <Chip on={pf.originMode === "me"} onClick={() => { pf.originMode = "me"; notify(); }}>{t.mapFromMe}</Chip>
          <Chip on={pf.originMode === "anchor"} onClick={() => { pf.originMode = "anchor"; notify(); }}>{pf.anchor.label}</Chip>
        </div>
      )}
      {pfOrigin() ? (
        <div className="flex flex-wrap gap-2">
          <Chip on={pf.radius === null} onClick={() => pfSetRadius(null)}>{t.chipAll}</Chip>
          {MAP_RADII.map(r => <Chip key={r} on={pf.radius === r} onClick={() => pfSetRadius(r)}>{t.mapKm(r)}</Chip>)}
        </div>
      ) : S.locStatus === "denied" ? <MapNote text={t.locDenied} />
        : S.locStatus === "asking" ? <MapNote text={t.locAsking} />
        : S.locStatus === "unavailable" ? <MapNote text={t.locUnavailable} btn={<MapBtn onClick={requestLocation}>{t.locRetry}</MapBtn>} />
        : <MapNote text={t.locNeededForRadius} btn={<MapBtn onClick={requestLocation}>{t.locAllow}</MapBtn>} />}
      {pf.anchor && <MapBtn quiet onClick={() => { pf.anchor = null; pf.originMode = "me"; notify(); }}>{t.mapClearAddress}</MapBtn>}
    </div>
  );
}

type Result = { lat: number; lng: number; label: string };

function popupEl(items: any[]) {
  const t = getT();
  const el = document.createElement("div");
  el.className = "map-pop";
  el.dir = isRtl() ? "rtl" : "ltr";
  const rows = items.slice(0, 6).map(a => `
    <button type="button" class="map-pop-row" data-open-id="${escHtml(a.id)}" style="--dot:${CATEGORY_COLOR[a.category] || "#0A8FBF"}">
      <span class="map-pop-dot"></span>
      <span class="map-pop-text"><b>${escHtml(a.title)}</b><small>${escHtml([t.categories[a.category] || a.category, distanceText(a)].filter(Boolean).join(" · "))}</small></span>
    </button>`).join("");
  el.innerHTML = `
    <p class="map-pop-venue"><svg viewBox="0 0 24 24" aria-hidden="true">${(ICONS as any).pin}</svg><span>${escHtml(items[0].location_name || items[0].neighborhood || "")}</span></p>
    ${rows}${items.length > 6 ? `<p class="map-pop-more">${escHtml(t.mapMore(items.length - 6))}</p>` : ""}`;
  // Leaflet stops clicks at the popup wrapper, so the handler lives on the content itself.
  el.addEventListener("click", e => {
    const row = (e.target as HTMLElement).closest("[data-open-id]") as HTMLElement | null;
    if (row) openDetail(row.dataset.openId!);
  });
  return el;
}

export default function MapScreen() {
  useApp();
  const t = getT();
  const rtl = isRtl();
  const pf = S.pf;
  const [panel, setPanel] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const seq = useRef(0);
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const userLayer = useRef<L.LayerGroup | null>(null);
  const panelRef = useRef<string | null>(null);
  panelRef.current = panel;
  const inputRef = useRef<HTMLInputElement>(null);
  const [mapFail, setMapFail] = useState(false);

  // Create the map once.
  useEffect(() => {
    if (!canvas.current) return;
    try {
      const m = LF.map(canvas.current, { minZoom: 7, zoomControl: false }).setView(DEFAULT_CENTER, 12);
      LF.control.zoom({ position: "bottomleft" }).addTo(m);
      baseTiles(m);
      markers.current = LF.layerGroup().addTo(m);
      userLayer.current = LF.layerGroup().addTo(m);
      m.on("click", () => {
        if (!panelRef.current) return;
        setPanel(null);
        inputRef.current?.blur();
      });
      map.current = m;
      requestAnimationFrame(() => m.invalidateSize());
    } catch { setMapFail(true); }
    return () => { map.current?.remove(); map.current = null; };
  }, []);

  const list = S.activities.filter(a => hasCoords(a) && passesPF(a));
  // Re-fit when what is shown or where the user/anchor is changes; a language change alone does not move the map.
  const sig = JSON.stringify([list.map(a => a.id), pf, S.userLoc]);
  useEffect(() => {
    const m = map.current;
    if (!m || !markers.current || !userLayer.current) return;
    markers.current.clearLayers();
    userLayer.current.clearLayers();
    const groups = new Map<string, any[]>();
    for (const a of list) {
      const k = a.lat.toFixed(4) + "," + a.lng.toFixed(4);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(a);
    }
    const pts: [number, number][] = [];
    for (const items of groups.values()) {
      const same = items.every(x => x.category === items[0].category);
      const color = same ? (CATEGORY_COLOR[items[0].category] || "#0A8FBF") : "#14120B";
      const pin = LF.divIcon({
        className: "map-pin-wrap",
        html: `<div class="map-pin" style="--pin:${color}">${items.length > 1 ? items.length : ""}</div>`,
        iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16]
      });
      LF.marker([items[0].lat, items[0].lng], { icon: pin }).addTo(markers.current)
        .bindPopup(() => popupEl(items), { maxWidth: 270, minWidth: 210 });
      pts.push([items[0].lat, items[0].lng]);
    }
    addUserDot(userLayer.current, S.userLoc);
    if (pf.anchor) {
      LF.marker([pf.anchor.lat, pf.anchor.lng], {
        icon: LF.divIcon({ className: "map-pin-wrap", html: `<div class="map-pin is-anchor"></div>`, iconSize: [32, 32], iconAnchor: [16, 16] }),
        interactive: false
      }).addTo(userLayer.current);
    }
    const origin = pfOrigin();
    let circle: L.Circle | null = null;
    if (origin && pf.radius != null) {
      circle = LF.circle([origin.lat, origin.lng], { radius: pf.radius * 1000, color: "#1F6FEB", weight: 1.5, fillOpacity: 0.05, interactive: false }).addTo(userLayer.current);
    }
    m.invalidateSize();
    if (circle) m.fitBounds(circle.getBounds(), { padding: [24, 24] });
    else if (pf.anchor && pf.originMode === "anchor") m.setView([pf.anchor.lat, pf.anchor.lng], 15);
    else if (pts.length) {
      const bounds = [...pts];
      // The user is included only when near the catalog; someone far away would get a world-sized view.
      if (S.userLoc && pts.some(p => haversineKm(S.userLoc!.lat, S.userLoc!.lng, p[0], p[1]) < 60)) bounds.push([S.userLoc.lat, S.userLoc.lng]);
      m.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    } else if (S.userLoc) m.setView([S.userLoc.lat, S.userLoc.lng], 13);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  // Address search goes to OpenStreetMap's Nominatim, only on Enter/button and only with the typed text.
  async function geocode(text: string) {
    if (!text) return;
    const my = ++seq.current;
    setLoading(true); setErr(""); setResults([]);
    try {
      const lang = ({ he: "he", ar: "ar", en: "en", ru: "ru" } as any)[S.lang] || "he";
      const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=il&accept-language=" + lang
        + "&viewbox=35.10,31.88,35.32,31.70&q=" + encodeURIComponent(text);
      const res = await fetch(url);
      if (!res.ok) throw new Error("http " + res.status);
      const data = await res.json();
      if (my !== seq.current) return;
      let rs: Result[] = data.map((x: any) => ({ lat: Number(x.lat), lng: Number(x.lon), label: String(x.display_name).split(",").slice(0, 2).join(",").trim() }));
      rs = rs.filter((r, i, all) => all.findIndex(x => x.label === r.label) === i);
      setResults(rs);
      if (!rs.length) setErr(getT().mapNoResults);
    } catch {
      if (my !== seq.current) return;
      setErr(getT().mapSearchFail);
    }
    setLoading(false);
  }

  const chips: [string, string, number][] = [
    ["cat", t.filterInterest, pf.cats.length],
    ["kind", t.filterKind, pf.kinds.length],
    ["place", t.filterPlace, pf.places.length],
    ["dist", pf.radius != null ? t.mapKm(pf.radius) : t.mapDistChip, pf.radius != null ? 1 : 0],
  ];

  function panelBody() {
    if (!panel) return null;
    if (panel === "search") {
      const qq = q.trim();
      const locals = qq ? pfPlaceList().filter(n => n.includes(qq)).slice(0, 4) : [];
      return (
        <>
          {locals.length > 0 && <>
            <p className="m-0 font-display text-xs font-bold text-ink-faint">{t.mapPlacesFound}</p>
            <div className="flex flex-wrap gap-2">
              {locals.map(name => <Chip key={name} on={false} onClick={() => { pf.places = [name]; setPanel(null); setQ(""); logUserEvent("filter"); notify(); }}>{name}</Chip>)}
            </div></>}
          {loading && <MapNote text={t.mapSearching} />}
          {results.length > 0 && <>
            <p className="m-0 font-display text-xs font-bold text-ink-faint">{t.mapAddressesFound}</p>
            {results.map((r, i) => (
              <button key={i} type="button" className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2.5 text-start hover:bg-secondary"
                onClick={() => {
                  pf.anchor = { lat: r.lat, lng: r.lng, label: r.label };
                  pf.originMode = "anchor";
                  if (pf.radius == null) pf.radius = 3; // an address with no distance would filter nothing
                  setPanel("dist"); setQ(r.label); setResults([]); notify();
                }}>
                <Icon name="pin" size="sm" className="text-primary" /><span>{r.label}</span>
              </button>))}
          </>}
          {err && <MapNote text={err} />}
          {!qq ? <p className="m-0 font-display text-xs font-bold text-ink-faint">{t.mapSearchHint}</p>
            : !loading && !results.length && !err && <MapBtn onClick={() => geocode(qq)}>{t.mapSearchAddress}</MapBtn>}
        </>
      );
    }
    return (
      <>
        {panel === "dist" ? <PfDistSection /> : (
          <div className="flex flex-wrap gap-2">
            {panel === "cat" && Object.keys(t.categories).map(c => (
              <Chip key={c} on={pf.cats.includes(c)} color={CATEGORY_COLOR[c]} onClick={() => pfToggle("cats", c)}>{t.categories[c]}</Chip>))}
            {panel === "kind" && Object.keys(KIND_KEYS).map(k => (
              <Chip key={k} on={pf.kinds.includes(k)} onClick={() => pfToggle("kinds", k)}>{t[KIND_KEYS[k]]}</Chip>))}
            {panel === "place" && pfPlaceList().map(p => (
              <Chip key={p} on={pf.places.includes(p)} onClick={() => pfToggle("places", p)}>{p}</Chip>))}
          </div>
        )}
        {pfActive() > 0 && <MapBtn quiet onClick={pfClear}>{t.filterClear}</MapBtn>}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center gap-3">
        <button type="button" aria-label={t.backLabel} onClick={() => back("home")}
          className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-card text-ink">
          <Icon name={rtl ? "chevronBack" : "chevron"} />
        </button>
        <h1 className="display display-md">{t.mapTitle}</h1>
      </header>
      <div className="relative isolate h-[calc(100dvh-190px)] min-h-[340px] overflow-hidden rounded-[22px] border-[1.5px] border-ink bg-secondary">
        <div ref={canvas} className="absolute inset-0 [direction:ltr]" />
        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-[500] flex flex-col gap-2 [&>*]:pointer-events-auto">
          <form role="search" className="flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-card ps-3.5 pe-1.5 shadow-lg"
            onSubmit={e => { e.preventDefault(); setPanel("search"); geocode(q.trim()); }}>
            <input ref={inputRef} type="search" autoComplete="off" aria-label="Search" value={q} placeholder={t.mapSearchPlaceholder}
              onFocus={() => setPanel(p => p === "search" ? p : "search")}
              onChange={e => { setQ(e.target.value); setResults([]); setErr(""); seq.current++; setLoading(false); setPanel("search"); }}
              className="min-w-0 flex-1 bg-transparent py-3 text-[15px] font-medium text-ink outline-none [&::-webkit-search-cancel-button]:appearance-none" />
            <button type="submit" aria-label="Search" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
              <Icon name="search" size="sm" />
            </button>
          </form>
          <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
            {chips.map(([k, label, n]) => (
              <button key={k} type="button" aria-expanded={panel === k} onClick={() => setPanel(panel === k ? null : k)}
                className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] py-2 ps-3.5 pe-2.5 font-display text-[13px] font-bold shadow-md",
                  n ? "border-primary bg-primary text-primary-foreground" : "border-ink bg-card text-ink")}>
                {label}{k !== "dist" && n ? ` · ${n}` : ""}
                <Icon name="chevronDown" size="sm" className={cn(panel === k && "rotate-180")} />
              </button>))}
          </div>
          {panel && (
            <div className="flex max-h-[46dvh] flex-col gap-2.5 overflow-y-auto rounded-[18px] border-[1.5px] border-ink bg-card p-3.5 shadow-xl">
              {panelBody()}
            </div>)}
        </div>
        {(mapFail || list.length === 0) && (
          <p className="absolute inset-x-3.5 top-3 z-[500] m-0 rounded-2xl bg-card px-3.5 py-2.5 text-[13px] text-ink-soft shadow-md" style={panel ? { display: "none" } : undefined}>
            {mapFail ? t.mapLoadFail : t.mapEmpty}
          </p>)}
        <button type="button" aria-label={t.locMe}
          onClick={() => { if (S.userLoc && map.current) map.current.flyTo([S.userLoc.lat, S.userLoc.lng], Math.max(map.current.getZoom(), 14)); requestLocation(); }}
          className="absolute bottom-7 right-3 z-[500] grid size-11 place-items-center rounded-full border-[1.5px] border-ink bg-card text-primary shadow-lg">
          <svg width="22" height="22" viewBox="0 0 24 24" className="fill-none stroke-current" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" /><circle cx="12" cy="12" r="7.6" /><path d="M12 2.4v3M12 18.6v3M2.4 12h3M18.6 12h3" />
          </svg>
        </button>
      </div>
    </div>
  );
}
