"use client";

import { useEffect, useState } from "react";
import { Clock3, ImageOff, MapPin } from "lucide-react";
import type { LiveStop, PlaceDetails, PlanAccess } from "@/lib/live-types";
import { visitRecommendation } from "@/lib/place-insight";

// Load visible-day cards sequentially, rather than bursting the free provider quota.
let detailQueue = Promise.resolve();

export function StopOverview({ stop, access, active }: { stop: LiveStop; access: PlanAccess; active: boolean }) {
  const [result, setResult] = useState<{ details: PlaceDetails | null; loading: boolean }>({ details: null, loading: true });
  const placeId = stop.place?.id;

  useEffect(() => {
    if (!active || !placeId) return;
    const controller = new AbortController();
    detailQueue = detailQueue.then(async () => {
      if (controller.signal.aborted) return;
      try {
        const response = await fetch(`/api/plans/${access.id}/places`, {
          method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${access.token}` },
          body: JSON.stringify({ placeId }),
        });
        if (!response.ok) throw new Error("Details unavailable.");
        const details = await response.json();
        if (!controller.signal.aborted) setResult({ details, loading: false });
      } catch {
        if (!controller.signal.aborted) setResult({ details: null, loading: false });
      }
    });
    return () => controller.abort();
  }, [access.id, access.token, placeId, active]);

  return <StopOverviewContent stop={stop} details={result.details} loading={result.loading} />;
}

export function StopOverviewContent({ stop, details, loading = false }: {
  stop: LiveStop;
  details: PlaceDetails | null;
  loading?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const photo = details?.photo;
  const place = stop.place;
  const insight = details?.insight ?? place?.insight;
  const recommendation = place && insight ? visitRecommendation(place.name, insight.text) : null;
  const reason = !place ? stop.reason : recommendation ?? (loading
    ? `Looking up what makes ${place.name} worth a visit…`
    : `Place-specific highlights for ${place.name} are unavailable. Check the venue's website before deciding to visit.`);
  return <div className={`stop-overview${place ? "" : " stop-overview-break"}`}>
    {place && <div className="stop-media">{photo && photo.url !== failedUrl ? <figure className="stop-photo">
      {/* Wikimedia thumbnails are already resized; never proxy arbitrary venue URLs. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt={place.name} width={400} height={320} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(photo.url)} />
      <figcaption><a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">{photo.author} / Wikimedia Commons</a> · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a> · cropped</figcaption>
    </figure> : <div className="stop-photo-placeholder" role="status"><ImageOff size={24} aria-hidden="true" /><span>{loading ? "Loading photo…" : "Photo unavailable"}</span></div>}</div>}
    <div className="stop-description">
      <h2>{stop.title}</h2>
      <p className="stop-reason">{reason}</p>
      {insight && recommendation && <p className="stop-reason-source">Based on: <a href={insight.sourceUrl} target="_blank" rel="noopener noreferrer">{insight.sourceName}</a> · <a href={insight.licenseUrl} target="_blank" rel="noopener noreferrer">{insight.licenseName}</a></p>}
      {place && <div className="stop-practical">
        <p className="stop-hours"><Clock3 size={15} aria-hidden="true" /><span><strong>Hours:</strong> {place.openingHours || "Unavailable — check with the venue"}</span></p>
        <a className="stop-map-link" href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=17/${place.lat}/${place.lon}`} target="_blank" rel="noopener noreferrer"><MapPin size={15} aria-hidden="true" /><span>{place.address} · Map ↗</span></a>
        {details?.website && <a className="stop-website-link" href={details.website} target="_blank" rel="noopener noreferrer">Official website ↗</a>}
      </div>}
    </div>
  </div>;
}
