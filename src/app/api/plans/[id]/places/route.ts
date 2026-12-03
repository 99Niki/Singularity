import { PlanningError } from "@/lib/live-validation";
import { assertLocalPrototype, errorResponse, json, readBody } from "@/lib/server/http";
import { authorizedJob } from "@/lib/server/jobs";
import { fetchPlaceDetails } from "@/lib/server/place-details";

let active = 0;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  let reserved = false;
  try {
    assertLocalPrototype(request);
    const { id } = await context.params;
    const job = authorizedJob(id, request.headers.get("authorization"));
    if (job.result.status !== "ready") throw new PlanningError("Plan is not ready yet.", 409);
    const { placeId } = await readBody(request);
    const place = typeof placeId === "string" ? job.result.plan.candidates.find((candidate) => candidate.id === placeId) : undefined;
    if (!place) {
      throw new PlanningError("Details must use a verified place from this plan.");
    }
    if (active >= 2) throw new PlanningError("Place details are busy. Please retry shortly.", 429);
    active++; reserved = true;
    return json(await fetchPlaceDetails(place.id, place));
  } catch (error) { return errorResponse(error); }
  finally { if (reserved) active--; }
}
