import { useEffect, useRef } from "react";
import type L from "leaflet";
import { S, useApp, L as getT, distanceText } from "@/lib/app";
import { hasCoords } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { LF, baseTiles, addUserDot, pinIcon } from "@/components/map/leaflet";
import { openMapSheet } from "@/components/MapSheet";

/** The small static map on the activity; tapping it opens the full-screen sheet. */
export function DetailMap({ a }: { a: any }) {
  useApp();
  const t = getT();
  const host = useRef<HTMLDivElement>(null);
  const loc = S.userLoc;
  useEffect(() => {
    if (!host.current || !hasCoords(a)) return;
    const m: L.Map = LF.map(host.current, {
      zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false,
      touchZoom: false, boxZoom: false, keyboard: false, tap: false
    } as any);
    baseTiles(m);
    LF.marker([a.lat, a.lng], { icon: pinIcon(a), interactive: false }).addTo(m);
    const layer = LF.layerGroup().addTo(m);
    addUserDot(layer, loc);
    if (loc) m.fitBounds([[a.lat, a.lng], [loc.lat, loc.lng]], { padding: [30, 30], maxZoom: 16 });
    else m.setView([a.lat, a.lng], 15);
    requestAnimationFrame(() => m.invalidateSize());
    return () => { m.remove(); };
  }, [a.id, loc?.lat, loc?.lng]);
  if (!hasCoords(a)) return null;
  const d = distanceText(a);
  const open = () => openMapSheet(a.id);
  return (
    <div role="button" tabIndex={0} aria-label={t.mapExpandLabel} onClick={open}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
      className="relative isolate cursor-pointer overflow-hidden rounded-[20px] border-[1.5px] border-ink">
      <div ref={host} className="h-[150px] [direction:ltr]" />
      <span className="absolute inset-0 z-[1000]" />
      <div className="flex items-center gap-2 bg-card px-3.5 py-2.5 font-display text-[13.5px] font-bold">
        <Icon name="pin" className="text-primary" />
        <span>{d ? t.distAway(d) : t.mapTapForDistance}</span>
        <span className="ms-auto text-[12.5px] text-primary">{t.mapExpand}</span>
      </div>
    </div>
  );
}
