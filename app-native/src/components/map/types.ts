import type { ReactNode } from "react";

/** One pin on the map. `count` > 1 draws a number (several activities at one venue). */
export type MapPin = { key: string; lat: number; lng: number; color: string; count?: number };
export type LatLng = { lat: number; lng: number; acc?: number };

/**
 * The single map component used by the map screen, the full-screen map sheet and the small map on an activity.
 * Two implementations behind one import: ActivityMap.tsx (react-native-maps, device) and ActivityMap.web.tsx
 * (Leaflet + OpenStreetMap, web). Callers never know which one they got.
 */
export type ActivityMapProps = {
  pins: MapPin[];
  userLoc?: LatLng | null;
  /** an address picked on the map screen */
  anchor?: LatLng | null;
  /** distance filter ring around the origin */
  circle?: { lat: number; lng: number; radiusKm: number } | null;
  /** dashed line from the user to the first pin */
  line?: boolean;
  /** pan and zoom enabled (off for the small map on an activity) */
  interactive?: boolean;
  /** what to frame: all of these points (or the circle when fitCircle), at most `maxZoom` */
  fitPoints?: [number, number][];
  fitCircle?: boolean;
  maxZoom?: number;
  padding?: number;
  /** when this string changes the map re-frames; changes to pins/location alone only redraw */
  fitKey: string;
  /** fly to a point once per `nonce` (the "my location" button) */
  flyTo?: { lat: number; lng: number; zoom: number; nonce: number } | null;
  onPinPress?: (key: string) => void;
  /** `at` is where the map was tapped (used to pick a meeting point). */
  onMapPress?: (at?: { lat: number; lng: number }) => void;
  /** shown instead of the map when it cannot render (device without map support, no tiles) */
  fallback?: ReactNode;
  accessibilityLabel?: string;
};

export const JERUSALEM: [number, number] = [31.7683, 35.2137];
export const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
// Device tiles: tile.openstreetmap.org answers 403 "Access blocked" to native apps that send no identifying Referer
// (Expo Go cannot set one), so the phone uses CARTO Voyager (OpenStreetMap data, no key, attribution required).
export const DEVICE_TILES = "https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png";
export const USER_BLUE = "#1F6FEB";
