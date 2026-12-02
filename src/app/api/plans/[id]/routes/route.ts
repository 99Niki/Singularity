import type { DayRoute } from "@/lib/live-types";
import { PlanningError, record } from "@/lib/live-validation";
import { assertLocalPrototype, errorResponse, json, readBody } from "@/lib/server/http";
import { authorizedJob } from "@/lib/server/jobs";
import { fetchDayRoute } from "@/lib/server/providers";

const cache = new Map<string, { expiresAt: number; route: DayRoute }>();
let active = 0;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  let reserved = false;
  try {
    assertLocalPrototype(request);
    const { id } = await context.params;
    const job = authorizedJob(id, request.headers.get("authorization"));
    if (job.result.status !== "ready") throw new PlanningError("Plan is not ready yet.", 409);
    const body = await readBody(request);
    if (!Array.isArray(body.stops) || body.stops.length < 2 || body.stops.length > 10) throw new PlanningError("Select 2–10 stops for route estimates.");
    if (body.mode !== "walk" && body.mode !== "drive") throw new PlanningError("Choose walking or driving estimates.");
    const candidates = new Map(job.result.plan.candidates.map((place) => [place.id, place]));
    const stops = body.stops.map((value) => {
      const stop = record(value);
      const place = typeof stop.placeId === "string" ? candidates.get(stop.placeId) : undefined;
      if (!place || typeof stop.id !== "string" || stop.id.length > 100) throw new PlanningError("Routes must use verified candidates from this plan.");
      return { id: stop.id, place };
    });
    const signature = JSON.stringify([id, body.mode, stops.map((stop) => [stop.id, stop.place.id])]);
    for (const [key, value] of cache) if (value.expiresAt < Date.now()) cache.delete(key);
    const existing = cache.get(signature);
    if (existing) return json(existing.route);
    if (active >= 2) throw new PlanningError("Route refresh busy. Please retry shortly.", 429);
    active++; reserved = true;
    const route = await fetchDayRoute(stops, body.mode);
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(signature, { route, expiresAt: Date.now() + 30 * 60_000 });
    return json(route);
  } catch (error) { return errorResponse(error); }
  finally { if (reserved) active--; }
}
