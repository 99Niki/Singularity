import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import ts from "typescript";

const moduleUrl = (text) => `data:text/javascript;base64,${Buffer.from(text).toString("base64")}`;
async function compile(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  let { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  outputText = outputText.replace('import "server-only";', "");
  for (const [from, to] of Object.entries(imports)) outputText = outputText.replaceAll(`"${from}"`, JSON.stringify(to));
  return moduleUrl(outputText);
}
const parsing = await compile("../src/lib/place-details.ts");
const insights = await compile("../src/lib/place-insight.ts");
const provider = moduleUrl(`
  export const state = { calls: 0, fail: false, properties: {}, wait: null };
  export async function geoRequest(path, parameters) {
    if (path !== "/v2/place-details" || parameters.features !== "details") throw Error("Unexpected paid/additional feature");
    state.calls++;
    if (state.fail) throw Error("Private provider error");
    if (state.wait) await state.wait;
    return { features: [{ properties: { feature_type: "details", place_id: "re-encoded-provider-id", ...state.properties } }] };
  }
`);
const { state } = await import(provider);
const { fetchPlaceDetails } = await import(await compile("../src/lib/server/place-details.ts", {
  "../place-details": parsing, "../place-insight": insights, "./providers": provider,
}));

const originalFetch = globalThis.fetch;
after(() => { globalThis.fetch = originalFetch; });
let publicCalls = 0;
let publicFailure = false;
let wikipediaMode = false;
let wikipediaHasImage = true;
globalThis.fetch = async (url, options) => {
  publicCalls++;
  assert.equal(options.redirect, "error");
  assert.equal(options.cache, "no-store");
  assert.ok(options.headers["User-Agent"].includes("Singularity"));
  if (publicFailure) return new Response("Not available", { status: 503 });
  if (wikipediaMode && url.hostname === "en.wikipedia.org") {
    assert.equal(url.searchParams.get("pilicense"), "free");
    assert.equal(url.searchParams.get("ggscoord"), "40.7|-74");
    assert.equal(url.searchParams.get("explaintext"), "1");
    assert.equal(url.searchParams.get("exintro"), "1");
    return Response.json({ query: { pages: { "1": {
      ns: 0, title: "Sample fixture museum",
      coordinates: [{ lat: 40.7, lon: -74, globe: "earth" }],
      original: wikipediaHasImage ? { source: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Sample_fixture.jpg" } : undefined,
      extract: "The sample fixture museum displays historic printing presses. Its demonstrations explain how books were made.",
    } } } });
  }
  assert.equal(url.hostname, "commons.wikimedia.org");
  assert.ok(["File:Sample fixture.jpg", "File:Sample_fixture.jpg"].includes(url.searchParams.get("titles")));
  assert.equal(url.searchParams.get("iiurlwidth"), "500");
  return Response.json({ query: { pages: { "1": { imageinfo: [{
    thumburl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Sample.jpg/800px-Sample.jpg",
    descriptionurl: "https://commons.wikimedia.org/wiki/File:Sample_fixture.jpg",
    extmetadata: {
      Artist: { value: "Sample fixture author" },
      LicenseShortName: { value: "CC BY 4.0" },
      LicenseUrl: { value: "https://creativecommons.org/licenses/by/4.0/" },
    },
  }] } } } });
};

test("details use provider contacts despite re-encoded IDs, cache results, and do not invent reviews", async () => {
  state.properties = { website: "https://example.org/", contact: { phone: "+1 212 555 0100" } };
  const details = await fetchPlaceDetails("cache-fixture");
  assert.equal(details.website, "https://example.org/");
  assert.equal(details.photo, null);
  assert.equal(details.email, null);
  assert.equal(details.reviews, undefined);
  assert.equal(await fetchPlaceDetails("cache-fixture"), details);
  assert.equal(state.calls, 1);
  assert.equal(publicCalls, 0);
});

test("simultaneous detail loads for a place share one provider request", async () => {
  const before = state.calls;
  let release;
  state.wait = new Promise((resolve) => { release = resolve; });
  const first = fetchPlaceDetails("concurrent-fixture");
  const second = fetchPlaceDetails("concurrent-fixture");
  release();
  assert.equal(await first, await second);
  assert.equal(state.calls, before + 1);
  state.wait = null;
});

test("only an exact media reference gets a licensed photo; unsupported media never triggers a name search", async () => {
  state.properties = { wiki_and_media: { wikimedia_commons: "File:Sample fixture.jpg" } };
  const details = await fetchPlaceDetails("photo-fixture");
  assert.equal(details.photo.author, "Sample fixture author");
  assert.equal(publicCalls, 1);
  state.properties = { wiki_and_media: { wikimedia_commons: "Category:Sample fixture", image: "https://example.org/image.jpg" } };
  assert.equal((await fetchPlaceDetails("unsupported-fixture")).photo, null);
  assert.equal(publicCalls, 1);
});

test("photo-provider failures leave venue contact details usable", async () => {
  publicFailure = true;
  state.properties = { website: "https://example.org/", wiki_and_media: { wikimedia_commons: "File:Sample fixture.jpg" } };
  const details = await fetchPlaceDetails("failed-photo-fixture");
  assert.equal(details.website, "https://example.org/");
  assert.equal(details.photo, null);
  publicFailure = false;
});

test("online fallback finds a name-and-location matched article and checks its Commons license", async () => {
  state.properties = {};
  wikipediaMode = true;
  const before = publicCalls;
  try {
    const details = await fetchPlaceDetails("search-fixture", { name: "Sample fixture museum", lat: 40.7, lon: -74 });
    assert.equal(details.photo.author, "Sample fixture author");
    assert.match(details.insight.text, /historic printing presses/);
    assert.equal(details.insight.sourceName, "Wikipedia");
    assert.equal(publicCalls, before + 2);
  } finally { wikipediaMode = false; }
});

test("a matched article can explain the place even when no photo exists", async () => {
  state.properties = {};
  wikipediaMode = true;
  wikipediaHasImage = false;
  const before = publicCalls;
  try {
    const details = await fetchPlaceDetails("facts-without-photo", { name: "Sample fixture museum", lat: 40.7, lon: -74 });
    assert.equal(details.photo, null);
    assert.match(details.insight.text, /historic printing presses/);
    assert.equal(publicCalls, before + 1);
  } finally {
    wikipediaMode = false;
    wikipediaHasImage = true;
  }
});

test("provider-specific facts survive a Wikipedia failure without another AI call", async () => {
  state.properties = {
    description: "The sample shop restores antique cameras. Its collection includes film photography equipment.",
  };
  publicFailure = true;
  const before = publicCalls;
  try {
    const details = await fetchPlaceDetails("provider-facts-fixture", { name: "Sample shop", lat: 40.7, lon: -74 });
    assert.equal(details.insight.text, state.properties.description);
    assert.equal(details.insight.sourceName, "Geoapify / OpenStreetMap");
    assert.equal(publicCalls, before + 1);
  } finally { publicFailure = false; }
});

test("missing-photo cache entries expire sooner than successful photo entries", () => {
  const cache = globalThis.singularityDetails.cache;
  const missing = cache.get("place-insight-v3:cache-fixture");
  const photo = cache.get("place-insight-v3:photo-fixture");
  assert.ok(missing.expiresAt - Date.now() <= 2 * 60_000);
  assert.ok(photo.expiresAt - Date.now() > 20 * 60_000);
});

test("free public-metadata cap stops calls while preserving contacts", async () => {
  state.properties = { website: "https://example.org/", wiki_and_media: { wikimedia_commons: "File:Sample fixture.jpg" } };
  const before = publicCalls;
  globalThis.singularityDetails.day = new Date().toISOString().slice(0, 10);
  globalThis.singularityDetails.publicRequests = 200;
  const details = await fetchPlaceDetails("limited-fixture");
  assert.equal(details.website, "https://example.org/");
  assert.equal(details.photo, null);
  assert.equal(publicCalls, before);
});

test("a failed venue-details request is not cached; retry can recover", async () => {
  state.fail = true;
  await assert.rejects(fetchPlaceDetails("retry-fixture"));
  state.fail = false;
  state.properties = {};
  const details = await fetchPlaceDetails("retry-fixture");
  assert.equal(details.website, null);
  assert.equal(details.photo, null);
});
