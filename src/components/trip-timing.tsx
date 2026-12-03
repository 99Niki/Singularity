"use client";

import { useState } from "react";
import { CalendarDays, Check } from "lucide-react";
import { dateRangeDayCount, normalizeDayCount, type Preferences } from "@/lib/intake";

export function TripTiming({ preferences, onConfirm }: {
  preferences: Preferences;
  onConfirm: (timing: Preferences) => void;
}) {
  const [mode, setMode] = useState<"dates" | "flexible">(preferences.startDate || !preferences.dates ? "dates" : "flexible");
  const [start, setStart] = useState(preferences.startDate ?? "");
  const [end, setEnd] = useState(preferences.endDate ?? "");
  const [days, setDays] = useState(preferences.length?.split(" ")[0] ?? "");
  const length = mode === "dates" ? dateRangeDayCount(start, end) : normalizeDayCount(days);
  const conflict = mode === "dates" && length && preferences.length && length !== preferences.length;
  const reversed = start && end && end < start;

  return <div className="trip-timing">
    {preferences.length && <p className="timing-known"><Check size={14} /> {preferences.length} currently noted.</p>}
    <div className="timing-modes" aria-label="Trip timing options">
      <button aria-pressed={mode === "dates"} onClick={() => setMode("dates")}><CalendarDays size={15} /> Choose dates</button>
      <button aria-pressed={mode === "flexible"} onClick={() => setMode("flexible")}>Dates are flexible</button>
    </div>
    <form onSubmit={(event) => {
      event.preventDefault();
      if (!length) return;
      onConfirm({
        length,
        dates: mode === "dates" ? `${start} → ${end}` : preferences.startDate ? "Still flexible" : preferences.dates || "Still flexible",
        ...(mode === "dates" ? { startDate: start, endDate: end } : {}),
      });
    }}>
      {mode === "dates" ? <>
        <div className="date-range-fields">
          <label htmlFor="trip-start">Start date<input id="trip-start" type="date" value={start} max={end || undefined} required aria-describedby="timing-help" onChange={(event) => setStart(event.target.value)} /></label>
          <span aria-hidden="true">→</span>
          <label htmlFor="trip-end">End date<input id="trip-end" type="date" value={end} min={start || undefined} required aria-describedby="timing-help" onChange={(event) => setEnd(event.target.value)} /></label>
        </div>
        <p id="timing-help" className="micro-copy">Both start and end dates count. A same-day visit is 1 calendar day.</p>
        {reversed && <p className="timing-error" role="alert">End date must be on or after the start date.</p>}
        {length && <p className="timing-total" role="status">{length} to make your own.</p>}
        {conflict && <p className="timing-warning">Your request said {preferences.length}. Confirming these dates will change the duration to {length}.</p>}
      </> : <>
        <label className="flexible-days" htmlFor="trip-days">Number of days<input id="trip-days" type="number" min="0" step="1" required value={days} onChange={(event) => setDays(event.target.value)} aria-describedby="timing-help" placeholder="e.g. 7" /></label>
        <p id="timing-help" className="micro-copy">Any whole number from 0 upward. 0 means a same-day visit without fixed dates.</p>
      </>}
      <button className="timing-confirm" type="submit" disabled={!length}>{mode === "dates" ? `Use these dates${length ? ` · ${length}` : ""}` : `Keep dates flexible${length ? ` · ${length}` : ""}`} <Check size={15} /></button>
    </form>
  </div>;
}
