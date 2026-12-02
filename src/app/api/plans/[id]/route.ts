import { assertLocalPrototype, errorResponse, json } from "@/lib/server/http";
import { authorizedJob } from "@/lib/server/jobs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertLocalPrototype(request);
    const { id } = await context.params;
    return json(authorizedJob(id, request.headers.get("authorization")).result);
  } catch (error) { return errorResponse(error); }
}
