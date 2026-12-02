import type { LiveStop, Place } from "./live-types";

export class PlanningError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new PlanningError("Invalid request data.");
  return value as Record<string, unknown>;
}

export function validatePreferences(value: unknown): Record<string, string> {
  const input = record(value);
  const result: Record<string, string> = {};
  for (const key of ["destination", "length", "dates", "travelers", "budget", "basis", "coverage", "pace", "interests", "transport", "stay", "startDate", "endDate"]) {
    if (input[key] === undefined && ["startDate", "endDate"].includes(key)) continue;
    if (typeof input[key] !== "string" || !input[key].trim() || input[key].length > 500) {
      throw new PlanningError(`Please provide a valid ${key} preference.`);
    }
    result[key] = input[key].trim();
  }
  const length = result.length.match(/^(\d+) days?$/);
  if (!length) throw new PlanningError("Choose a whole-number trip duration.");
  const days = Number(length[1]);
  if (!Number.isSafeInteger(days) || days < 0 || days > 14) {
    throw new PlanningError("Live generation currently supports 0–14 days to protect the free quota. 0 is a same-day visit.");
  }
  if (result.startDate || result.endDate) {
    const first = Date.parse(`${result.startDate}T00:00:00Z`);
    const last = Date.parse(`${result.endDate}T00:00:00Z`);
    if (!Number.isFinite(first) || !Number.isFinite(last) || last < first ||
      new Date(first).toISOString().slice(0, 10) !== result.startDate ||
      new Date(last).toISOString().slice(0, 10) !== result.endDate ||
      (last - first) / 86_400_000 + 1 !== days) throw new PlanningError("Dates and trip duration do not match.");
  }
  return result;
}

export function validateDraft(value: unknown, candidates: Place[], days: number): LiveStop[] {
  const draft = record(value);
  if (!Array.isArray(draft.stops) || draft.stops.length < days || draft.stops.length > days * 6) {
    throw new PlanningError("The AI returned an incomplete itinerary. Please try again.", 502);
  }
  const places = new Map(candidates.map((place) => [place.id, place]));
  const used = new Set<string>();
  const counts = new Map<number, number>();
  const stops = draft.stops.map((value, index) => {
    const stop = record(value);
    const place = typeof stop.placeId === "string" ? places.get(stop.placeId) : undefined;
    if (!place || used.has(place.id) || !Number.isInteger(stop.day) || Number(stop.day) < 1 || Number(stop.day) > days ||
      typeof stop.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(stop.time) ||
      !Number.isInteger(stop.duration) || Number(stop.duration) < 15 || Number(stop.duration) > 240) {
      throw new PlanningError("The AI returned an invalid or unverified stop. No draft was applied.", 502);
    }
    used.add(place.id);
    counts.set(Number(stop.day), (counts.get(Number(stop.day)) ?? 0) + 1);
    return {
      id: `stop-${index}`, place, title: place.name, day: Number(stop.day),
      time: stop.time, duration: Number(stop.duration),
      // A safe templated explanation prevents unsupported factual claims in AI prose.
      reason: `Suggested ${place.categories.some((category) => category.startsWith("catering")) ? "meal stop" : "visit"} based on your interests, pace, and nearby stops. Visit duration is an AI estimate, not venue information.`,
    };
  });
  if (counts.size !== days || [...counts.values()].some((count) => count > 6)) {
    throw new PlanningError("The AI did not cover every day within the stop limit. Please try again.", 502);
  }
  return stops.sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
}

export function scheduleWarnings(stops: LiveStop[], travelMinutes: Map<string, number> = new Map()): string[] {
  const warnings: string[] = [];
  for (let index = 0; index < stops.length; index++) {
    const stop = stops[index];
    const next = stops[index + 1];
    const minutes = Number(stop.time.slice(0, 2)) * 60 + Number(stop.time.slice(3));
    if (minutes + stop.duration > 1440) warnings.push(`${stop.title} extends past midnight.`);
    if (!next) continue;
    const nextMinutes = Number(next.time.slice(0, 2)) * 60 + Number(next.time.slice(3));
    const travel = travelMinutes.get(`${stop.id}:${next.id}`) ?? 0;
    if (minutes + stop.duration + travel > nextMinutes) {
      warnings.push(`${stop.title} and ${next.title}: timing overlap or insufficient travel time.`);
    }
  }
  return warnings;
}
