import "server-only";
import { PlanningError, record } from "../live-validation";

export function assertLocalPrototype(request: Request) {
  // Authentication and durable quotas are deliberately deferred. Never expose
  // these key-backed endpoints as an unauthenticated production service.
  if (process.env.NODE_ENV === "production") throw new PlanningError("Live planning is local-development only until authentication and durable quotas are implemented.", 503);
  const url = new URL(request.url);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) throw new PlanningError("Live prototype requests must use localhost.", 403);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) throw new PlanningError("Cross-origin requests are not permitted.", 403);
  if (request.headers.get("sec-fetch-site") === "cross-site") throw new PlanningError("Cross-site requests are not permitted.", 403);
}

export async function readBody(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) throw new PlanningError("Expected JSON.", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new PlanningError("Missing request body.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16_384) { await reader.cancel(); throw new PlanningError("Request is too large.", 413); }
    chunks.push(value);
  }
  try { return record(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
  catch (error) {
    if (error instanceof PlanningError) throw error;
    throw new PlanningError("Invalid JSON.");
  }
}

export function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

export function errorResponse(error: unknown) {
  return json({ error: error instanceof PlanningError ? error.message : "Planning service failed. Please try again; no sample data was substituted." }, error instanceof PlanningError ? error.status : 500);
}
