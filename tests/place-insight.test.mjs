import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/place-insight.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { providerInsight, shortPlaceDescription, visitRecommendation, wikipediaInsight } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("keeps up to three source sentences without adding generic interest-based filler", () => {
  const description = "The sample shop restores antique cameras. Its collection includes film photography equipment. Workshops demonstrate darkroom techniques. A fourth sentence is omitted.";
  assert.equal(shortPlaceDescription(description), "The sample shop restores antique cameras. Its collection includes film photography equipment. Workshops demonstrate darkroom techniques.");
  assert.equal(shortPlaceDescription("This small museum displays historic printing equipment."), "This small museum displays historic printing equipment.");
  assert.equal(shortPlaceDescription(null), null);
  assert.equal(shortPlaceDescription(""), null);
  assert.equal(shortPlaceDescription("Museum"), null);
});

test("does not execute source markup or present missing descriptions as facts", () => {
  assert.equal(shortPlaceDescription("<script>alert('bad')</script><p>This sample museum displays historic printing equipment.[12]</p>"), "This sample museum displays historic printing equipment.");
  assert.equal(shortPlaceDescription("a".repeat(12_001)), null);
});

test("two venues in the same category retain distinct sourced highlights", () => {
  const place = { lat: 40.7, lon: -74 };
  const press = providerInsight("The sample museum displays historic printing presses. Its demonstrations explain how books were made.", place);
  const camera = providerInsight("The sample museum displays antique cameras. Its exhibits explore film photography.", place);
  assert.notEqual(press.text, camera.text);
  assert.equal(press.sourceName, "Geoapify / OpenStreetMap");
  assert.match(press.sourceUrl, /openstreetmap.org/);
  assert.equal(providerInsight(undefined, place), null);
});

test("Wikipedia excerpts include exact article and reuse-license attribution", () => {
  const page = { ns: 0, title: "Sample Museum", extract: "The sample museum occupies a former printing house. Its working collection includes historic presses." };
  const insight = wikipediaInsight(page);
  assert.equal(insight.text, page.extract);
  assert.equal(insight.sourceUrl, "https://en.wikipedia.org/wiki/Sample_Museum");
  assert.equal(insight.licenseName, "CC BY-SA 4.0");
  assert.equal(wikipediaInsight({ ...page, extract: "" }), null);
  assert.equal(wikipediaInsight({ ...page, ns: 6 }), null);
  assert.equal(wikipediaInsight(null), null);
});

// Wording fixtures illustrate the tone; they are not fetched reviews/menu claims.
test("visitor pitches lead with a specific draw instead of an encyclopedia introduction", () => {
  const description = "The sample restaurant is a chain founded in 1980. It is known for its signature cheesecakes and wide selection of flavors. The dessert menu includes individual slices.";
  assert.equal(visitRecommendation("Sample Cheesecake Restaurant", description),
    "Go to Sample Cheesecake Restaurant for its signature cheesecakes and wide selection of flavors. The dessert menu includes individual slices.");
  const museum = visitRecommendation("Sample Museum", "Sample Museum displays historic printing presses. Its working demonstrations show how books were made.");
  assert.equal(museum, "Visit Sample Museum to see historic printing presses. Its working demonstrations show how books were made.");
});

test("pitches retain different reasons for venues in the same category", () => {
  const bread = visitRecommendation("Sample Bakery", "The bakery specializes in sourdough bread made on site. Its menu includes seeded loaves.");
  const cake = visitRecommendation("Sample Cake Shop", "The shop specializes in custom celebration cakes. Its menu includes fruit fillings.");
  assert.match(bread, /Go to Sample Bakery for sourdough bread made on site/);
  assert.match(cake, /Go to Sample Cake Shop for custom celebration cakes/);
  assert.doesNotMatch(bread, /based on your interests|highly recommended|best/);
});

test("does not invent superlatives, visitor consensus, or reverse negative/past facts", () => {
  assert.equal(visitRecommendation("Sample Cafe", "Visitors recommend the best cafe in the world."), null);
  const negative = "The sample cafe does not serve cheesecake.";
  assert.equal(visitRecommendation("Sample Cafe", negative), negative);
  const historical = "The sample museum formerly housed a collection of antique cameras.";
  assert.equal(visitRecommendation("Sample Museum", historical), historical);
  assert.equal(visitRecommendation("Sample Museum", ""), null);
});
