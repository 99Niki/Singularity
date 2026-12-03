import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const insightSource = await readFile(new URL("../src/lib/place-insight.ts", import.meta.url), "utf8");
const insightOutput = ts.transpileModule(insightSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const insightModule = `data:text/javascript;base64,${Buffer.from(insightOutput).toString("base64")}`;
const { visitRecommendation } = await import(insightModule);
const source = await readFile(new URL("../src/components/stop-overview.tsx", import.meta.url), "utf8");
let { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
});
for (const dependency of ["react", "react/jsx-runtime", "lucide-react"]) {
  outputText = outputText.replaceAll(`"${dependency}"`, JSON.stringify(pathToFileURL(require.resolve(dependency)).href));
}
outputText = outputText.replaceAll('"@/lib/place-insight"', JSON.stringify(insightModule));
const { StopOverviewContent } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
// Explicit UI fixtures, not real recommendations or photo availability claims.
const place = {
  id: "sample-place", name: "Sample museum", address: "Sample address",
  lat: 40.7, lon: -74, categories: ["entertainment.museum"], openingHours: "Mo-Su 10:00-17:00",
  insight: {
    text: "Sample museum displays historic printing presses. Its working demonstrations show how books were made.",
    sourceName: "Geoapify / OpenStreetMap", sourceUrl: "https://www.openstreetmap.org/",
    licenseName: "ODbL", licenseUrl: "https://www.openstreetmap.org/copyright",
  },
};
const stop = {
  id: "sample-stop", title: place.name, place, day: 1, time: "10:00", duration: 60,
  reason: "Suggested visit based on your interests, pace, and nearby stops. Visit duration is an AI estimate, not venue information.",
};
const details = {
  website: "https://example.org/visit", phone: "+1 212 555 0100", email: "sample@example.org",
  photo: {
    url: "https://upload.wikimedia.org/sample.jpg", sourceUrl: "https://commons.wikimedia.org/wiki/File:Sample.jpg",
    author: "Sample fixture author", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  },
  checkedAt: "2026-12-02T00:00:00Z",
};
const render = (props = {}) => renderToStaticMarkup(React.createElement(StopOverviewContent, { stop, details, ...props }));

test("compact card orders photo, title, short reason, hours, map, and optional official website", () => {
  const html = render();
  const positions = ["<figure", "<h2>", visitRecommendation(place.name, place.insight.text), "Hours:", "stop-map-link", "Official website"].map((text) => html.indexOf(text));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual([...positions].sort((a, b) => a - b), positions);
  assert.ok(html.includes('href="https://example.org/visit"'));
  assert.ok(html.includes("openstreetmap.org/?mlat=40.7"));
  assert.ok(html.includes("Sample fixture author"));
  assert.ok(html.includes('href="https://creativecommons.org/licenses/by/4.0/"'));
  assert.doesNotMatch(html, /Venue phone|Venue email|Traveler reviews|Load free|tel:|mailto:/);
  assert.doesNotMatch(html, /based on your interests|Visit duration is an AI estimate/);
});

test("missing website is omitted entirely; missing photo and hours are compact", () => {
  const html = render({ details: { ...details, website: null, photo: null }, stop: { ...stop, place: { ...place, openingHours: null } } });
  assert.doesNotMatch(html, /Official website|stop-website-link|<figure/);
  assert.match(html, /Photo unavailable/);
  assert.match(html, /Unavailable — check with the venue/);
  assert.match(html, /stop-map-link/);
});

test("loading or failed details never hide the plan reason, hours, or map", () => {
  const loading = render({ details: null, loading: true });
  assert.match(loading, /Loading photo/);
  assert.match(loading, /stop-map-link/);
  assert.ok(loading.includes(visitRecommendation(place.name, place.insight.text)));
  const unavailable = render({ details: null });
  assert.match(unavailable, /Photo unavailable/);
  assert.doesNotMatch(unavailable, /Official website/);
});

test("loaded place-specific highlights replace generic legacy text and cite their source", () => {
  const insight = {
    text: "The sample shop restores antique cameras. Visitors can browse its collection of film photography equipment.",
    sourceName: "Wikipedia", sourceUrl: "https://en.wikipedia.org/wiki/Sample_shop",
    licenseName: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  };
  const html = render({ details: { ...details, insight } });
  assert.ok(html.includes(visitRecommendation(place.name, insight.text)));
  assert.match(html, /Based on:/);
  assert.ok(html.includes(insight.sourceUrl));
  assert.match(html, /CC BY-SA 4.0/);
  assert.doesNotMatch(html, /based on your interests|Visit duration is an AI estimate/);
});

test("missing source facts are honest, never replaced by generic or invented recommendations", () => {
  const noFacts = { ...stop, place: { ...place, insight: null } };
  const html = render({ stop: noFacts, details: null });
  assert.match(html, /Place-specific highlights for Sample museum are unavailable/);
  assert.doesNotMatch(html, /based on your interests|Visit duration is an AI estimate|Based on:/);
  assert.match(render({ stop: noFacts, details: null, loading: true }), /Looking up what makes Sample museum worth a visit/);
});

test("open breaks have no place photo, map, website, or invented venue details", () => {
  const html = render({ stop: { ...stop, place: null, title: "Open break" }, details: null });
  assert.match(html, /Open break/);
  assert.doesNotMatch(html, /stop-media|stop-map-link|Official website|Hours:/);
});
