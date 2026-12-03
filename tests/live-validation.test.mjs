import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/live-validation.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { validatePreferences, validateDraft, scheduleWarnings } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

const preferences = {
  destination: "Seattle, USA", length: "2 days", dates: "Still flexible",
  travelers: "4 travelers", budget: "$800", basis: "Whole group",
  coverage: "Destination spending only", pace: "Slow & local",
  interests: "Food & parks", transport: "Walking", stay: "Hotel",
};
const places = ["park", "cafe", "museum"].map((id) => ({
  id, name: id, address: "Provider address", lat: 47.6, lon: -122.3,
  categories: ["tourism.sights"], openingHours: null,
}));
const stop = (placeId, day = 1, time = "10:00") => ({ placeId, day, time, duration: 60 });

test("validates structured preferences and strips unapproved properties", () => {
  assert.deepEqual(validatePreferences({ ...preferences, secret: "do not send" }), preferences);
});

test("live duration caps protect the quota; same-day visits are valid", () => {
  assert.equal(validatePreferences({ ...preferences, length: "0 days" }).length, "0 days");
  for (const length of ["15 days", "-1 days", "1.5 days", "unknown"]) {
    assert.throws(() => validatePreferences({ ...preferences, length }));
  }
});

test("rejects missing, huge, or mismatched date preferences", () => {
  assert.throws(() => validatePreferences({ ...preferences, destination: "" }));
  assert.throws(() => validatePreferences({ ...preferences, interests: "x".repeat(501) }));
  assert.throws(() => validatePreferences({ ...preferences, startDate: "2026-12-01", endDate: "2026-12-03" }));
  assert.equal(validatePreferences({ ...preferences, startDate: "2026-12-01", endDate: "2026-12-02" }).length, "2 days");
});

test("AI selects real provider IDs; provider names replace any generated names", () => {
  const result = validateDraft({ stops: [{ ...stop("park"), title: "Invented attraction" }, stop("cafe", 2)] }, places, 2);
  assert.equal(result[0].title, "park");
  assert.equal(result[0].place.id, "park");
});

test("stop reasons use each place's source facts, never generic or invented AI prose", () => {
  const candidates = places.map((place, index) => ({
    ...place, insight: { text: `Source facts specifically about ${place.name}: collection ${index}.` },
  }));
  const result = validateDraft({ stops: [
    { ...stop("park"), reason: "Invented award-winning destination with five-star reviews" },
    stop("cafe", 2),
  ] }, candidates, 2);
  assert.equal(result[0].reason, candidates[0].insight.text);
  assert.equal(result[1].reason, candidates[1].insight.text);
  assert.notEqual(result[0].reason, result[1].reason);
  assert.doesNotMatch(result[0].reason, /award-winning|reviews|based on your interests/);
  const missing = validateDraft({ stops: [stop("park")] }, places, 1);
  assert.match(missing[0].reason, /Place-specific highlights for park are unavailable/);
});

test("rejects invented places, duplicates, missing days, and invalid times", () => {
  for (const stops of [
    [stop("fake"), stop("cafe", 2)],
    [stop("park"), stop("park", 2)],
    [stop("park"), stop("cafe")],
    [stop("park", 1, "25:00"), stop("cafe", 2)],
    [stop("park"), { ...stop("cafe", 2), duration: -1 }],
  ]) assert.throws(() => validateDraft({ stops }, places, 2));
});

test("schedule warnings include overlaps and provider travel estimates without changing times", () => {
  const stops = validateDraft({ stops: [stop("park", 1, "10:00"), stop("cafe", 1, "11:10")] }, places, 1);
  assert.deepEqual(scheduleWarnings(stops), []);
  const before = structuredClone(stops);
  assert.equal(scheduleWarnings(stops, new Map([["stop-0:stop-1", 20]])).length, 1);
  assert.deepEqual(stops, before);
  assert.equal(scheduleWarnings([{ ...stops[0], time: "23:45", duration: 60 }]).length, 1);
});
