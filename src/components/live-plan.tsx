"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, Trash2, Undo2 } from "lucide-react";
import type { DayRoute, LiveStop, TravelMode } from "@/lib/live-types";
import { scheduleWarnings } from "@/lib/live-validation";
import type { ReadyDraft } from "./live-generation";
import { TripMap } from "./trip-map";

export function LivePlanEditor({ draft, active, onBack }: { draft: ReadyDraft; active: boolean; onBack: () => void }) {
  const { plan, access } = draft;
  const [stops, setStops] = useState(plan.stops);
  const [previous, setPrevious] = useState<LiveStop[] | null>(null);
  const [day, setDay] = useState(1);
  const [mode, setMode] = useState<TravelMode>(plan.mode);
  const [route, setRoute] = useState<DayRoute | null>(null);
  const [routeError, setRouteError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState("");
  const [addId, setAddId] = useState("");
  const today = useMemo(() => stops.filter((stop) => stop.day === day), [stops, day]);
  const routeStops = today.filter((stop) => stop.place);
  const routeKey = JSON.stringify(routeStops.map((stop) => ({ id: stop.id, placeId: stop.place!.id })));
  const [loadedKey, setLoadedKey] = useState("");
  const desiredKey = `${mode}:${routeKey}`;
  // Never display estimates for a previous stop order, day, or mode.
  const currentRoute = loadedKey === desiredKey ? route : null;
  const legMinutes = new Map(currentRoute?.legs.map((leg) => [`${leg.from}:${leg.to}`, leg.minutes]));
  const warnings = scheduleWarnings(today, legMinutes);
  const available = plan.candidates.filter((place) => !stops.some((stop) => stop.place?.id === place.id));

  useEffect(() => {
    if (!active || JSON.parse(routeKey).length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setRefreshing(true); setRouteError("");
      try {
        const response = await fetch(`/api/plans/${access.id}/routes`, {
          method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${access.token}` },
          body: JSON.stringify({ stops: JSON.parse(routeKey), mode }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Route estimates are unavailable.");
        setRoute(data); setLoadedKey(`${mode}:${routeKey}`);
      } catch (error) {
        if (!controller.signal.aborted) { setRouteError(error instanceof Error ? error.message : "Route estimates unavailable."); setRoute(null); }
      } finally { if (!controller.signal.aborted) setRefreshing(false); }
    }, 600);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [access.id, access.token, routeKey, mode, retry, active]);

  function edit(next: LiveStop[]) {
    setPrevious(stops); setStops(next);
    setNotice("Updated. Other times were not shifted. Review the timing warnings and refreshed routes.");
  }

  function moveEarlier(stop: LiveStop, index: number) {
    const next = [...stops];
    const a = next.findIndex((item) => item.id === stop.id);
    const b = next.findIndex((item) => item.id === today[index - 1].id);
    [next[a], next[b]] = [next[b], next[a]];
    edit(next);
  }

  const dateForDay = (value: number) => {
    if (!plan.preferences.startDate) return "";
    const date = new Date(`${plan.preferences.startDate}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + value - 1);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  };

  return <section className="plan-workspace" aria-labelledby="plan-title">
    <button className="subtle-button" onClick={onBack}><ArrowLeft size={16} /> Back to conversation</button>
    <div className="plan-heading"><div><span className="eyebrow">REAL PLACES. YOUR KIND OF DAYS.</span><h1 id="plan-title" tabIndex={-1}>{plan.destination.label}</h1></div><span className="pill">{plan.days} {plan.days === 1 ? "day" : "days"} · {plan.preferences.travelers}</span></div>
    <p className="disclosure">Place names and coordinates: Geoapify / OpenStreetMap. Schedule and visit durations: AI estimates, not confirmed opening times. Prices, reservations, group capacity, and accessibility are unverified. Session-only plan; refresh loses it.</p>
    <details className="plan-preferences"><summary>Your planning preferences & assumptions</summary><dl>{Object.entries(plan.preferences).filter(([key]) => !["startDate", "endDate"].includes(key)).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><p>No confirmed hotel starting point. Searches cover places within 10 km of the selected city center. Group capacity and budget compliance cannot be guaranteed without price/availability data.</p></details>
    <div className="plan-layout">
      <div>
        <div className="day-tabs live-day-tabs" aria-label="Choose itinerary day">{Array.from({ length: plan.days }, (_, index) => index + 1).map((value) => <button key={value} aria-pressed={day === value} onClick={() => setDay(value)}>Day {value}<small>{dateForDay(value) || "Your little escape"}</small></button>)}</div>
        <div className="edit-notice" role="status">{notice || "Change a time, move a stop, or add a real place from the candidates."}</div>
        {previous && <button className="subtle-button" onClick={() => { setStops(previous); setPrevious(null); setNotice("Last edit undone."); }}><Undo2 size={15} /> Undo last edit</button>}
        {warnings.length > 0 && <div className="timing-warning" role="status"><strong>Check your schedule</strong><ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></div>}
        <p className="micro-copy">Opening-hour compatibility is not automatically checked. {routeStops.length >= 2 && !currentRoute ? "Travel estimates pending or unavailable; timing checks may be incomplete." : "Travel times are estimates, not live traffic."}</p>
        <p className="day-summary">{today.reduce((total, stop) => total + stop.duration, 0)} min of visits (suggested) · {currentRoute ? `${currentRoute.legs.reduce((total, leg) => total + leg.minutes, 0)} min of ${mode === "walk" ? "walking" : "driving"} (estimated)` : routeStops.length < 2 ? "No between-place route needed" : "Travel total unavailable"}</p>
        {!today.length && <p className="empty-day">A little room to wander. Add a place or move one here from another day.</p>}
        {today.map((stop, index) => {
          const next = today[index + 1];
          const leg = currentRoute?.legs.find((item) => item.from === stop.id && item.to === next?.id);
          return <article className="itinerary-stop" key={stop.id}>
            <div className="stop-number">{index + 1}</div>
            <div className="stop-body"><span className="eyebrow">{stop.place ? stop.place.categories.find((category) => category.includes(".")) || "Explore" : "Open break"}</span><h2>{stop.title}</h2><p>{stop.reason}</p>
              {stop.place && <><p className="place-address">{stop.place.address}</p><p className="micro-copy">Hours: {stop.place.openingHours ? `${stop.place.openingHours} (provider data; confirm with venue)` : "Unavailable — check with the venue"}</p><a className="place-link" href={`https://www.openstreetmap.org/?mlat=${stop.place.lat}&mlon=${stop.place.lon}#map=17/${stop.place.lat}/${stop.place.lon}`} target="_blank" rel="noopener noreferrer">View this location ↗</a></>}
              <div className="stop-controls">
                <label>Start time<input type="time" value={stop.time} aria-label={`Start time for ${stop.title}`} onChange={(event) => { if (event.target.value) edit(stops.map((item) => item.id === stop.id ? { ...item, time: event.target.value } : item)); }} /></label>
                <label>Minutes<input type="number" min="15" max="480" step="15" value={stop.duration} aria-label={`Duration for ${stop.title}`} onChange={(event) => { const duration = Number(event.target.value); if (Number.isInteger(duration) && duration >= 15 && duration <= 480) edit(stops.map((item) => item.id === stop.id ? { ...item, duration } : item)); }} /></label>
                <label>Move to<select value={stop.day} aria-label={`Day for ${stop.title}`} onChange={(event) => edit(stops.map((item) => item.id === stop.id ? { ...item, day: Number(event.target.value) } : item))}>{Array.from({ length: plan.days }, (_, index) => index + 1).map((value) => <option key={value} value={value}>Day {value}</option>)}</select></label>
                <button className="subtle-button" disabled={!index} aria-label={`Move ${stop.title} earlier`} onClick={() => moveEarlier(stop, index)}>↑ Earlier</button>
                <button className="delete-button" aria-label={`Delete ${stop.title}`} onClick={() => edit(stops.filter((item) => item.id !== stop.id))}><Trash2 size={16} /></button>
              </div>
              {next && <p className="route-placeholder">{leg ? `${mode === "walk" ? "Walk" : "Drive"} ~${leg.minutes} min · ${(leg.meters / 1000).toFixed(1)} km` : "Travel estimate pending / unavailable"} → next stop</p>}
            </div>
          </article>;
        })}
        <form className="add-place-form" onSubmit={(event) => {
          event.preventDefault();
          const place = available.find((item) => item.id === addId);
          if (!place) return;
          edit([...stops, { id: crypto.randomUUID(), place, title: place.name, day, time: "15:00", duration: 60, reason: "Added by you. Time and duration are suggestions; check the venue and routes." }]);
          setAddId("");
        }}><label htmlFor="add-place">Add a verified place<select id="add-place" value={addId} onChange={(event) => setAddId(event.target.value)}><option value="">Choose from nearby candidates…</option>{available.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}</select></label><button className="timing-confirm" disabled={!addId}><Plus size={15} /> Add to Day {day}</button></form>
      </div>
      <aside className="plan-aside">
        <label className="route-mode">Route estimates<select value={mode} onChange={(event) => setMode(event.target.value as TravelMode)}><option value="walk">Walking</option><option value="drive">Driving (not live traffic)</option></select></label>
        {active && <TripMap stops={today} route={currentRoute} destination={plan.destination} />}
        <p className="micro-copy" role="status">{routeStops.length < 2 ? "Add two places for route estimates." : refreshing ? "Refreshing routes…" : currentRoute ? `Geoapify estimates checked ${new Date(currentRoute.checkedAt).toLocaleTimeString()}.` : "Route estimates pending / unavailable."}</p>
        {routeError && <div className="timing-error" role="alert">{routeError}<button className="subtle-button" onClick={() => setRetry((value) => value + 1)}>Retry routes</button></div>}
        <div className="travel-options"><span className="eyebrow">THE PRACTICAL DETAILS</span><h2>Keep a little flexibility.</h2><p>Public-transit timetables, live traffic, flight/hotel prices, and total costs are unavailable. Walking estimates are never labeled as subway travel.</p><a href={`https://www.google.com/maps/search/${encodeURIComponent(plan.destination.label)}`} target="_blank" rel="noopener noreferrer">Check transport on Google Maps ↗</a><a href={`https://www.airbnb.com/s/${encodeURIComponent(plan.destination.label)}/homes`} target="_blank" rel="noopener noreferrer">Search Airbnb ↗</a><small>External searches only. No verified booking quotes.</small></div>
        <p className="provider-attribution">Place and route data: <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Powered by Geoapify</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></p>
      </aside>
    </div>
  </section>;
}
