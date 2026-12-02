import { PlanningError } from "@/lib/live-validation";
import { assertLocalPrototype, errorResponse, json, readBody } from "@/lib/server/http";
import { findDestinations } from "@/lib/server/providers";

export async function POST(request: Request) {
  try {
    assertLocalPrototype(request);
    const body = await readBody(request);
    if (typeof body.query !== "string" || !body.query.trim() || body.query.length > 200) throw new PlanningError("Enter a city and country (up to 200 characters).");
    const destinations = await findDestinations(body.query.trim());
    return json({ destinations });
  } catch (error) { return errorResponse(error); }
}
