import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const moduleUrl = (text) => `data:text/javascript;base64,${Buffer.from(text).toString("base64")}`;
async function compile(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  let { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  outputText = outputText.replace('import "server-only";', "");
  for (const [from, to] of Object.entries(imports)) outputText = outputText.replaceAll(`"${from}"`, JSON.stringify(to));
  return moduleUrl(outputText);
}
const validation = await compile("../src/lib/live-validation.ts");
const http = await compile("../src/lib/server/http.ts", { "../live-validation": validation });
// Offline authorization/job/provider doubles; no real plan, key, or provider call.
const backend = moduleUrl(`
  import { PlanningError } from ${JSON.stringify(validation)};
  export const state = { calls: 0, ready: true, fail: false, blocked: false, releases: [] };
  export function authorizedJob(id, token) {
    if (id !== "sample-plan" || token !== "Bearer sample-token") throw new PlanningError("Invalid access.", 404);
    return { result: state.ready ? { status: "ready", plan: { candidates: [{ id: "sample-place" }] } } : { status: "running" } };
  }
  export async function fetchPlaceDetails() {
    state.calls++;
    if (state.blocked) await new Promise(resolve => state.releases.push(resolve));
    if (state.fail) throw new Error("Sensitive provider body or credential");
    return { website: null, phone: null, email: null, photo: null, checkedAt: "2026-12-02T00:00:00Z" };
  }
`);
const { state } = await import(backend);
const route = await compile("../src/app/api/plans/[id]/places/route.ts", {
  "@/lib/live-validation": validation, "@/lib/server/http": http,
  "@/lib/server/jobs": backend, "@/lib/server/place-details": backend,
});
const { POST } = await import(route);
const context = { params: Promise.resolve({ id: "sample-plan" }) };
function request({ origin = "http://localhost:3000", token = "Bearer sample-token", placeId = "sample-place" } = {}) {
  return new Request("http://localhost:3000/api/plans/sample-plan/places", {
    method: "POST", headers: { origin, authorization: token, "content-type": "application/json" },
    body: JSON.stringify({ placeId }),
  });
}

test("place-details API checks origin, access, job status, and candidate membership before providers", async () => {
  assert.equal((await POST(request({ origin: "https://example.org" }), context)).status, 403);
  assert.equal((await POST(request({ token: "" }), context)).status, 404);
  assert.equal((await POST(request({ placeId: "arbitrary-provider-id" }), context)).status, 400);
  state.ready = false;
  assert.equal((await POST(request(), context)).status, 409);
  state.ready = true;
  assert.equal(state.calls, 0);
});

test("place-details API rejects production use without provider calls", async () => {
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    assert.equal((await POST(request(), context)).status, 503);
    assert.equal(state.calls, 0);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test("place-details API returns explicit missing fields with no-store headers", async () => {
  const response = await POST(request(), context);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { website: null, phone: null, email: null, photo: null, checkedAt: "2026-12-02T00:00:00Z" });
  assert.equal(state.calls, 1);
});

test("place-details API does not expose unexpected provider errors", async () => {
  state.fail = true;
  const response = await POST(request(), context);
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /Sensitive|credential/);
  state.fail = false;
});

test("place-details API limits concurrent requests and releases capacity", async () => {
  state.blocked = true;
  const first = POST(request(), context);
  const second = POST(request(), context);
  try {
    // Allow body reading to settle, without live network or a timing-based sleep.
    while (state.releases.length < 2) await new Promise(setImmediate);
    assert.equal((await POST(request(), context)).status, 429);
  } finally {
    state.blocked = false;
    for (const release of state.releases) release();
    await Promise.all([first, second]);
  }
  assert.equal((await POST(request(), context)).status, 200);
});
