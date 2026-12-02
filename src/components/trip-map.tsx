"use client";

import { useEffect, useRef, useState } from "react";
import type { DayRoute, Destination, LiveStop } from "@/lib/live-types";

export function TripMap({ stops, route, destination }: { stops: LiveStop[]; route: DayRoute | null; destination: Destination }) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    let destroy: (() => void) | undefined;
    void import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      const map = L.map(container.current, { scrollWheelZoom: false }).setView([destination.lat, destination.lon], 12);
      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      tiles.on("tileerror", () => setError("Some map tiles could not load. The itinerary and external map links still work."));
      const points: [number, number][] = [];
      stops.forEach((stop, index) => {
        if (!stop.place) return;
        const point: [number, number] = [stop.place.lat, stop.place.lon];
        points.push(point);
        const popup = document.createElement("span");
        popup.textContent = `${index + 1}. ${stop.place.name}`;
        L.marker(point, { icon: L.divIcon({
          className: "map-pin", html: `<span>${index + 1}</span>`, iconSize: [28, 28], iconAnchor: [14, 14],
        }) }).addTo(map).bindPopup(popup);
      });
      for (const line of route?.lines ?? []) L.polyline(line.map(([lon, lat]) => [lat, lon]), { color: "#7760b6", weight: 4 }).addTo(map);
      if (points.length > 1) map.fitBounds(points, { padding: [30, 30], maxZoom: 15 });
      else if (points.length === 1) map.setView(points[0], 14);
      const observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(container.current);
      destroy = () => { observer.disconnect(); map.remove(); };
    }).catch(() => { if (!cancelled) setError("The interactive map could not load."); });
    return () => { cancelled = true; destroy?.(); };
  }, [stops, route, destination]);

  return <div className="live-map-card">
    <div ref={container} className="live-map" role="region" aria-label="Interactive map of selected day stops" />
    {error && <p className="micro-copy" role="status">{error}</p>}
    <p className="micro-copy">Map tiles: OpenStreetMap (best-effort service). Solid lines appear only for provider-returned routes.</p>
  </div>;
}
