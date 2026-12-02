import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/demo-intake.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
});
const { dateRangeDayCount, normalizeDayCount, normalizeTravelerCount, parseDemoRequest, questions } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("recognizes the destination rather than the departure city", () => {
  const preferences = parseDemoRequest("Help me plan a 3 day trip from Chicago to New York");
  assert.equal(preferences.destination, "New York");
  assert.equal(preferences.length, "3 days");
  assert.equal(questions.find((question) => !preferences[question.key]).key, "dates");
});

test("recognizes basic details without assuming budget coverage", () => {
  const preferences = parseDemoRequest("A relaxed solo trip to San Francisco, five days, $900 per person, flexible dates");
  assert.equal(preferences.destination, "San Francisco");
  assert.equal(preferences.length, "5 days");
  assert.equal(preferences.travelers, "Solo trip");
  assert.equal(preferences.pace, "Slow & local");
  assert.equal(preferences.budget, "$900");
  assert.equal(preferences.basis, "Per person");
  assert.equal(preferences.coverage, undefined);
});

test("asks for unknown information rather than inventing preferences", () => {
  assert.deepEqual(parseDemoRequest("Surprise me"), {});
});

test("supports destination aliases and group counts", () => {
  const preferences = parseDemoRequest("3 days to NYC for 4 travelers, whole group budget");
  assert.equal(preferences.destination, "New York");
  assert.equal(preferences.travelers, "4 travelers");
  assert.equal(preferences.basis, "Whole group");
});

test("recognizes destinations outside the original five cities", () => {
  assert.equal(parseDemoRequest("A 2day trip to Seattle, USA, flexible dates, $500 per person").destination, "Seattle, USA");
  assert.equal(parseDemoRequest("A solo trip to Tokyo, Japan for 5 days").destination, "Tokyo, Japan");
});

test("skips the duration question for compact, spaced, and hyphenated day counts", () => {
  for (const duration of ["3day", "3days", "3 day", "3 days", "3-day", "3-day trip", "three days"]) {
    const preferences = parseDemoRequest(`help me plan a ${duration} trip from chicago to new york.`);
    assert.equal(preferences.length, "3 days", duration);
    assert.equal(questions.find((question) => !preferences[question.key]).key, "dates");
  }
});

test("accepts zero, one, and larger whole-number durations", () => {
  for (const count of [0, 1, 8, 14, 30, 365]) {
    const expected = `${count} ${count === 1 ? "day" : "days"}`;
    assert.equal(normalizeDayCount(String(count)), expected);
    assert.equal(parseDemoRequest(`A ${count}day trip to New York`).length, expected);
  }
  assert.equal(parseDemoRequest("eight days in New York").length, "8 days");
});

test("does not accept missing, negative, fractional, or unsafe day counts", () => {
  for (const value of ["", " ", "-1", "1.5", "unknown", "Infinity", "9007199254740992"]) {
    assert.equal(normalizeDayCount(value), undefined, value);
  }
  for (const duration of ["-3 days", "1.5 days", "9007199254740992 days"]) {
    assert.equal(parseDemoRequest(duration).length, undefined, duration);
  }
});

test("date ranges count both endpoints, including same-day visits", () => {
  assert.equal(dateRangeDayCount("2026-12-10", "2026-12-12"), "3 days");
  assert.equal(dateRangeDayCount("2026-12-10", "2026-12-10"), "1 day");
  assert.equal(dateRangeDayCount("2026-12-31", "2027-01-02"), "3 days");
  assert.equal(dateRangeDayCount("2028-02-28", "2028-03-01"), "3 days");
  assert.equal(dateRangeDayCount("2026-03-07", "2026-03-09"), "3 days");
});

test("invalid, incomplete, and reversed date ranges are rejected", () => {
  for (const [start, end] of [
    ["", "2026-12-12"], ["2026-12-12", ""],
    ["2026-12-12", "2026-12-10"], ["2026-02-30", "2026-03-05"],
    ["2026-02-29", "2026-03-05"], ["not a date", "2026-12-12"],
  ]) assert.equal(dateRangeDayCount(start, end), undefined);
});

test("traveler counts support solo trips and larger groups without a preset cap", () => {
  assert.equal(normalizeTravelerCount("1"), "Solo trip");
  assert.equal(normalizeTravelerCount("2"), "2 travelers");
  assert.equal(normalizeTravelerCount("25"), "25 travelers");
  assert.equal(normalizeTravelerCount("100"), "100 travelers");
  for (const value of ["", "0", "-1", "1.5", "unknown", "9007199254740992"]) {
    assert.equal(normalizeTravelerCount(value), undefined);
  }
  assert.equal(parseDemoRequest("a trip for 0 travelers").travelers, undefined);
  assert.equal(parseDemoRequest("a trip for 1 travelers").travelers, "Solo trip");
});
