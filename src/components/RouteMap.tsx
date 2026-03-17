import { useEffect, useRef } from "react";
import L from "leaflet";
import { EvacuationRoute, HazardAlert } from "@/lib/evacuation-types";

// Fix Leaflet default icon paths broken by Vite bundling
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

interface RouteMapProps {
  route: EvacuationRoute;
  hazards?: HazardAlert[];
}

const HAZARD_EMOJI: Record<HazardAlert["type"], string> = {
  fire: "🔥", flood: "💧", blocked: "🚧", collapse: "🏚️", chemical: "☣️",
};

function circleIcon(color: string, size: number) {
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 0 10px ${color};"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function hazardIcon(type: HazardAlert["type"]) {
  return L.divIcon({
    className: "",
    html: `<div style="font-size:24px;line-height:1;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.8))">${HAZARD_EMOJI[type]}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

export default function RouteMap({ route, hazards = [] }: RouteMapProps) {
  const divRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = divRef.current;
    if (!el) return;

    // Nuke any previous instance
    if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }

    // Use a unique ID to avoid Leaflet "already initialized" errors
    el.id = `leaflet-map-${route.id}-${Date.now()}`;

    const latlngs: L.LatLngTuple[] = route.points.map(p => [p.lat, p.lng]);
    const center = latlngs[Math.floor(latlngs.length / 2)];

    const map = L.map(el, { center, zoom: 13, zoomControl: true });
    mapRef.current = map;

    // OSM tiles
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    // Route line
    const line = L.polyline(latlngs, {
      color: "#f59e0b", weight: 5, opacity: 0.9, dashArray: "12 5",
    }).addTo(map);
    map.fitBounds(line.getBounds(), { padding: [40, 40] });

    // Waypoint markers
    route.points.forEach((pt, i) => {
      const isStart = i === 0;
      const isEnd = i === route.points.length - 1;
      if (isStart || isEnd) {
        L.marker([pt.lat, pt.lng], { icon: circleIcon(isStart ? "#f59e0b" : "#22c55e", 18) })
          .addTo(map)
          .bindPopup(`<b>${isStart ? "🟡 Start" : "🟢 Destination"}</b><br/>${pt.label}`);
      } else {
        L.marker([pt.lat, pt.lng], { icon: circleIcon("#818cf8", 10) })
          .addTo(map)
          .bindTooltip(pt.label, { direction: "top" });
      }
    });

    // Hazard markers
    hazards
      .filter(h => h.lat && h.lng && h.affectedRouteIds?.includes(route.id))
      .forEach(h => {
        L.marker([h.lat!, h.lng!], { icon: hazardIcon(h.type) })
          .addTo(map)
          .bindPopup(`<b style="color:#ef4444">⚠️ ${h.severity.toUpperCase()}</b><br/>${h.message}`);
      });

    // invalidateSize after layout settles — belt and suspenders
    const timers = [
      setTimeout(() => map.invalidateSize(), 0),
      setTimeout(() => map.invalidateSize(), 150),
      setTimeout(() => map.invalidateSize(), 400),
    ];

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);

    return () => {
      timers.forEach(clearTimeout);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [route.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ height: 300, width: "100%", borderRadius: 12, overflow: "hidden", border: "1px solid #333", position: "relative", zIndex: 0 }}>
      <div ref={divRef} style={{ height: "100%", width: "100%" }} />
    </div>
  );
}
