import { PlanningError, validatePreferences } from "@/lib/live-validation";
import { assertLocalPrototype, errorResponse, json, readBody } from "@/lib/server/http";
import { createJob } from "@/lib/server/jobs";

export async function POST(request: Request) {
  try {
    assertLocalPrototype(request);
    const body = await readBody(request);
    if (body.consent !== true) throw new PlanningError("Confirm the AI privacy notice before generating.", 403);
    if (typeof body.destinationId !== "string" || body.destinationId.length > 1000) throw new PlanningError("Select a confirmed destination.");
    const preferences = validatePreferences(body.preferences);
    if (!process.env.GEMINI_API_KEY || !process.env.GEOAPIFY_API_KEY) throw new PlanningError("Configure GEMINI_API_KEY and GEOAPIFY_API_KEY and restart the server.", 503);
    return json(createJob(preferences, body.destinationId), 202);
  } catch (error) { return errorResponse(error); }
}
