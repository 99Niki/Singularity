"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, MapPin, Sparkles } from "lucide-react";
import type { Destination, JobResponse, LivePlan, PlanAccess } from "@/lib/live-types";
import type { Preferences } from "@/lib/demo-intake";

export interface ReadyDraft { access: PlanAccess; plan: LivePlan }

export function LiveGeneration({ preferences, draft, onReady, onOpen }: {
  preferences: Preferences;
  draft: ReadyDraft | null;
  onReady: (draft: ReadyDraft) => void;
  onOpen: () => void;
}) {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [selected, setSelected] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [access, setAccess] = useState<PlanAccess | null>(null);

  useEffect(() => {
    if (!access) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const response = await fetch(`/api/plans/${access!.id}`, {
          headers: { Authorization: `Bearer ${access!.token}` }, signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not check planning progress.");
        const job = result as JobResponse;
        if (job.status === "error") throw new Error(job.error);
        if (job.status === "ready") {
          onReady({ access: access!, plan: job.plan });
          setBusy(false); setProgress("Your draft is ready to review.");
          return;
        }
        setProgress(job.progress);
        timer = setTimeout(poll, 1500);
      } catch (error) {
        if (controller.signal.aborted) return;
        setError(error instanceof Error ? error.message : "Planning failed.");
        setBusy(false); setProgress("");
      }
    }
    void poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [access, onReady]);

  async function locate() {
    setBusy(true); setError(""); setProgress("Checking destination…");
    try {
      const response = await fetch("/api/destinations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: preferences.destination }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Destination lookup failed.");
      setDestinations(data.destinations);
      setSelected(data.destinations[0]?.id ?? "");
      if (!data.destinations.length) throw new Error("No city found. Start a new trip with a city and country.");
      setProgress("");
    } catch (error) { setError(error instanceof Error ? error.message : "Destination lookup failed."); }
    finally { setBusy(false); }
  }

  async function generate() {
    setBusy(true); setError(""); setProgress("Starting your live draft…");
    try {
      const response = await fetch("/api/plans", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences, destinationId: selected, consent }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start planning.");
      setAccess(data);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not start planning.");
      setBusy(false); setProgress("");
    }
  }

  return <div className="live-generation">
    <p className="preview-copy">Let’s turn your answers into real places, a day-by-day draft, and a map. First confirm the city so we don’t plan for the wrong place.</p>
    {!destinations.length ? <button className="timing-confirm" disabled={busy} onClick={locate}><MapPin size={16} /> Find {preferences.destination}</button> : <>
      <label className="destination-confirm" htmlFor="confirmed-city">Confirm your destination<select id="confirmed-city" value={selected} onChange={(event) => setSelected(event.target.value)} disabled={busy}>{destinations.map((destination) => <option key={destination.id} value={destination.id}>{destination.label}</option>)}</select></label>
      <label className="privacy-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} disabled={busy} /><span>I agree to send my planning preferences to Gemini. Google’s free tier may use this content to improve its products. I have not included sensitive personal information.</span></label>
      <p className="micro-copy">Original prompt and transport/accessibility/stay free text are not sent to Gemini. Places and routes use Geoapify. Local prototype: up to 14 days, 10 AI attempts/day per server process. No billing is enabled by this app.</p>
      <button className="timing-confirm" disabled={busy || !consent || !selected} onClick={generate}><Sparkles size={16} /> {draft ? "Prepare another draft" : "Create my live trip draft"}</button>
    </>}
    {progress && <p className="generation-progress" role="status">{progress}</p>}
    {error && <p className="timing-error" role="alert">{error} Your answers and any existing plan are unchanged.</p>}
    {draft && <button className="plan-preview" onClick={onOpen} disabled={busy}>
      <span className="preview-art"><MapPin size={30} /></span>
      <span><small>REAL PLACE DATA · AI SCHEDULE ESTIMATES</small><strong>{draft.plan.destination.label}</strong><span>{draft.plan.days} {draft.plan.days === 1 ? "day" : "days"} · {draft.plan.stops.length} stops · open your editable plan</span></span><ArrowUpRight size={22} />
    </button>}
    {destinations.length > 0 && <p className="provider-attribution">Place data: <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Powered by Geoapify</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></p>}
    <p className="micro-copy">Provider data may be incomplete or outdated. No live flight/hotel prices, group reservations, or guaranteed budget totals. Route estimates load when you open the plan.</p>
  </div>;
}
