// Leaflet helpers shared by the map screen, the activity's small map and the full-screen map sheet.
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./map.css";
import { CATEGORY_COLOR } from "@/lib/format";

export const LF = L;
export const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = "&copy; OpenStreetMap";
export const DEFAULT_CENTER: [number, number] = [31.7683, 35.2137];

export function baseTiles(map: L.Map) {
  map.attributionControl.setPrefix(false);
  L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: OSM_ATTRIBUTION }).addTo(map);
}

export function pinIcon(a: any) {
  return L.divIcon({
    className: "map-pin-wrap",
    html: `<div class="map-pin" style="--pin:${CATEGORY_COLOR[a.category] || "#0A8FBF"}"></div>`,
    iconSize: [32, 32], iconAnchor: [16, 16]
  });
}

/** The user's position: a dot, with an accuracy ring when the fix is good. */
export function addUserDot(layer: L.LayerGroup, loc: { lat: number; lng: number; acc?: number } | null) {
  if (!loc) return;
  if (loc.acc && loc.acc < 1500) {
    L.circle([loc.lat, loc.lng], { radius: loc.acc, color: "#1F6FEB", weight: 1, fillOpacity: 0.1, interactive: false }).addTo(layer);
  }
  L.circleMarker([loc.lat, loc.lng], { radius: 8, color: "#fff", weight: 3, fillColor: "#1F6FEB", fillOpacity: 1, interactive: false }).addTo(layer);
}
