// DEVICE implementation (iOS / Android): react-native-maps with OpenStreetMap raster tiles.
// The web twin is ActivityMap.web.tsx (Leaflet). On Android the base map is switched off ("none") and OSM tiles
// are the only layer, so no Google Maps API key is needed in Expo Go; on iOS the tiles overlay Apple Maps.
// If the native map module cannot render, the caller's `fallback` (venue list + directions link) is shown.
import { Component, useEffect, useRef, type ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import MapView, { Circle, Marker, Polyline, UrlTile } from "react-native-maps";
import { Text } from "@/components/ui/text";
import { type ActivityMapProps, DEVICE_TILES, JERUSALEM, USER_BLUE } from "./types";

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: any) { console.warn("map unavailable:", e?.message); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const deltaForZoom = (zoom: number) => 360 / Math.pow(2, zoom);

function NativeMap(p: ActivityMapProps) {
  const ref = useRef<MapView | null>(null);
  const lastFit = useRef("");
  const lastFly = useRef(0);
  const ready = useRef(false);

  const fit = () => {
    const m = ref.current;
    if (!m || !ready.current || lastFit.current === p.fitKey) return;
    lastFit.current = p.fitKey;
    const pad = p.padding ?? 40;
    const edgePadding = { top: pad, right: pad, bottom: pad, left: pad };
    let pts: [number, number][] | undefined = p.fitPoints;
    if (p.fitCircle && p.circle) {
      const dLat = p.circle.radiusKm / 111, dLng = p.circle.radiusKm / (111 * Math.cos((p.circle.lat * Math.PI) / 180));
      pts = [[p.circle.lat - dLat, p.circle.lng - dLng], [p.circle.lat + dLat, p.circle.lng + dLng]];
    }
    if (pts && pts.length > 1) m.fitToCoordinates(pts.map(([latitude, longitude]) => ({ latitude, longitude })), { edgePadding, animated: false });
    else if (pts && pts.length === 1) {
      const d = deltaForZoom(p.maxZoom ?? 15) * 1.5;
      m.animateToRegion({ latitude: pts[0][0], longitude: pts[0][1], latitudeDelta: d, longitudeDelta: d }, 0);
    }
  };
  useEffect(fit, [p.fitKey, p.fitPoints?.length]);
  useEffect(() => {
    const f = p.flyTo;
    if (f && ref.current && f.nonce !== lastFly.current) {
      lastFly.current = f.nonce;
      const d = deltaForZoom(f.zoom) * 1.5;
      ref.current.animateToRegion({ latitude: f.lat, longitude: f.lng, latitudeDelta: d, longitudeDelta: d }, 400);
    }
  }, [p.flyTo]);

  const u = p.userLoc;
  return (
    <View style={{ flex: 1, minHeight: 100 }} accessibilityLabel={p.accessibilityLabel}>
      <MapView ref={ref} style={{ flex: 1 }} mapType={Platform.OS === "android" ? "none" : "standard"}
        initialRegion={{ latitude: JERUSALEM[0], longitude: JERUSALEM[1], latitudeDelta: 0.12, longitudeDelta: 0.12 }}
        scrollEnabled={p.interactive !== false} zoomEnabled={p.interactive !== false} rotateEnabled={false} pitchEnabled={false}
        toolbarEnabled={false} showsCompass={false} onPress={(e) => { const c = e?.nativeEvent?.coordinate; p.onMapPress?.(c ? { lat: c.latitude, lng: c.longitude } : undefined); }}
        onMapReady={() => { ready.current = true; fit(); }}>
        <UrlTile urlTemplate={DEVICE_TILES} maximumZ={19} flipY={false} zIndex={-1} />
        {p.pins.map(pin => (
          <Marker key={pin.key} coordinate={{ latitude: pin.lat, longitude: pin.lng }} tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }}
            onPress={p.onPinPress ? () => p.onPinPress!(pin.key) : undefined}>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: pin.color, borderWidth: 3, borderColor: "#fff", alignItems: "center", justifyContent: "center" }}>
              {pin.count && pin.count > 1 ? <Text weight="800" size={13} style={{ color: "#fff" }}>{String(pin.count)}</Text> : null}
            </View>
          </Marker>
        ))}
        {u && <Marker coordinate={{ latitude: u.lat, longitude: u.lng }} tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }}>
          <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: USER_BLUE, borderWidth: 3, borderColor: "#fff" }} />
        </Marker>}
        {u && p.line && p.pins[0] && <Polyline coordinates={[{ latitude: u.lat, longitude: u.lng }, { latitude: p.pins[0].lat, longitude: p.pins[0].lng }]}
          strokeColor={USER_BLUE} strokeWidth={3} lineDashPattern={[2, 8]} lineCap="round" />}
        {p.anchor && <Marker coordinate={{ latitude: p.anchor.lat, longitude: p.anchor.lng }} tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#14120B", borderWidth: 3, borderColor: "#fff", alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#fff" }} />
          </View>
        </Marker>}
        {p.circle && <Circle center={{ latitude: p.circle.lat, longitude: p.circle.lng }} radius={p.circle.radiusKm * 1000}
          strokeColor={USER_BLUE} strokeWidth={1.5} fillColor="rgba(31,111,235,0.06)" />}
      </MapView>
      <View pointerEvents="none" style={{ position: "absolute", bottom: 2, end: 6 }}>
        <Text size={9} style={{ color: "#444", backgroundColor: "rgba(255,255,255,0.7)", paddingHorizontal: 3 }}>© OpenStreetMap · CARTO</Text>
      </View>
    </View>
  );
}

export default function ActivityMap(p: ActivityMapProps) {
  const fb = <>{p.fallback ?? null}</>;
  return <Boundary fallback={fb}><NativeMap {...p} /></Boundary>;
}
