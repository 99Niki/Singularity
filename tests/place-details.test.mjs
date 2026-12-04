import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/place-details.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { commonsFile, commonsPhoto, contactDetails, nearbyWikipediaImage, websiteUrl, wikidataImage, wikipediaImage, wikipediaTitle } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("accepts public website links without inferring a website from a place name", () => {
  assert.equal(websiteUrl("https://www.example.org/visit"), "https://www.example.org/visit");
  assert.equal(websiteUrl("http://example.org/"), "http://example.org/");
  for (const value of [
    undefined, "", "example.org", "javascript:alert(1)", "data:text/html,hello",
    "//example.org", "https://user:password@example.org", "https://localhost/",
    "http://127.0.0.1/", "http://[::1]/", "http://venue.local/", "http://example.org:8080/",
    "https://example.org/\nattack", "https://example.org\\attack",
  ]) assert.equal(websiteUrl(value), null, String(value));
});

test("keeps only validated provider contact fields; missing is null, never fabricated", () => {
  assert.deepEqual(contactDetails({
    website: "https://example.org/visit", contact: { phone: "+1 (212) 555-0100", email: "info@example.org" },
    description: "Pretend these are real traveler reviews",
  }), { website: "https://example.org/visit", phone: "+1 (212) 555-0100", email: "info@example.org" });
  assert.deepEqual(contactDetails({ brand_details: { website: "https://example.org/" } }), { website: null, phone: null, email: null });
  assert.deepEqual(contactDetails({ website: "javascript:alert(1)", contact: { phone: "tel:evil", email: "staff@example.org?bcc=attacker@example.org" } }), { website: null, phone: null, email: null });
  assert.deepEqual(contactDetails(null), { website: null, phone: null, email: null });
});

test("requires an exact Commons file, not a category, remote URL, or guess", () => {
  assert.equal(commonsFile("File:Example building.jpg"), "File:Example building.jpg");
  assert.equal(commonsFile("https://commons.wikimedia.org/wiki/File:Example%20building.jpg"), "File:Example building.jpg");
  assert.equal(commonsFile("https://upload.wikimedia.org/wikipedia/commons/a/ab/Example_building.jpg"), "File:Example_building.jpg");
  assert.equal(commonsFile("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Example_building.jpg/500px-Example_building.jpg?source=commons"), "File:Example_building.jpg");
  for (const value of ["Category:San Francisco", "Golden Gate Bridge", "https://example.org/photo.jpg", "File:bad.svg", "File:bad.jpg\nattack", "File:../bad.jpg"]) {
    assert.equal(commonsFile(value), null, value);
  }
});

test("Wikipedia references are English article titles, not arbitrary hosts or special pages", () => {
  assert.equal(wikipediaTitle("en:Sample Museum"), "Sample Museum");
  assert.equal(wikipediaTitle("https://en.wikipedia.org/wiki/Sample_Museum"), "Sample_Museum");
  for (const value of ["en:Special:Search", "en:File:Example.jpg", "https://example.org/Sample_Museum", "https://en.wikipedia.org.evil.org/wiki/Sample", "de:Sample", "en:Sample|Other"]) {
    assert.equal(wikipediaTitle(value), null);
  }
});

const wikiPage = {
  ns: 0, title: "Sample Museum", coordinates: [{ lat: 40.7, lon: -74, globe: "earth" }],
  original: { source: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Sample_museum.jpg" },
};
const wikiResponse = (...pages) => ({ query: { pages: Object.fromEntries(pages.map((page, index) => [index, page])) } });

test("linked Wikipedia lead images still require an exact Commons file", () => {
  assert.equal(wikipediaImage(wikiResponse(wikiPage)), "File:Sample_museum.jpg");
  assert.equal(wikipediaImage(wikiResponse({ ...wikiPage, original: { source: "https://upload.wikimedia.org/wikipedia/en/a/ab/Nonfree.jpg" } })), null);
  assert.equal(wikipediaImage(wikiResponse({ ...wikiPage, ns: 6 })), null);
});

test("nearby photo discovery requires the correct name and coordinates, not merely a nearby image", () => {
  const place = { name: "Sample Museum", lat: 40.7, lon: -74 };
  assert.equal(nearbyWikipediaImage(wikiResponse(wikiPage), place), "File:Sample_museum.jpg");
  assert.equal(nearbyWikipediaImage(wikiResponse({ ...wikiPage, title: "Sample Museum (New York)" }), place), "File:Sample_museum.jpg");
  assert.equal(nearbyWikipediaImage(wikiResponse({ ...wikiPage, title: "Another Museum" }), place), null);
  assert.equal(nearbyWikipediaImage(wikiResponse({ ...wikiPage, coordinates: [{ lat: 41.7, lon: -74, globe: "earth" }] }), place), null);
  assert.equal(nearbyWikipediaImage(wikiResponse({ ...wikiPage, coordinates: [] }), place), null);
  assert.equal(nearbyWikipediaImage(wikiResponse(wikiPage, { ...wikiPage, title: "Sample Museum (another branch)" }), place), null);
});

test("uses only the linked Wikidata entity's non-deprecated image claim", () => {
  const claim = (file, rank = "normal") => ({ rank, mainsnak: { datavalue: { value: file } } });
  const data = { entities: { Q1: { claims: { P18: [claim("Old.jpg", "deprecated"), claim("First.jpg"), claim("Preferred.jpg", "preferred")] } } } };
  assert.equal(wikidataImage(data, "Q1"), "File:Preferred.jpg");
  assert.equal(wikidataImage(data, "Q2"), null);
  assert.equal(wikidataImage({ entities: { Q1: { claims: { P18: [claim("Old.jpg", "deprecated")] } } } }, "Q1"), null);
});

// Sample metadata fixture, not a live place/photo availability claim.
const photoInfo = {
  thumburl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg/800px-Example.jpg",
  descriptionurl: "https://commons.wikimedia.org/wiki/File:Example.jpg",
  extmetadata: {
    Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:Example">Example &amp; Photographer</a>' },
    LicenseShortName: { value: "CC BY-SA 4.0" },
    LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0/" },
  },
};
const response = (info) => ({ query: { pages: { "1": { imageinfo: [info] } } } });

test("photos include a source, plain-text author, and supported license attribution", () => {
  assert.deepEqual(commonsPhoto(response(photoInfo)), {
    url: photoInfo.thumburl,
    sourceUrl: photoInfo.descriptionurl,
    author: "Example & Photographer",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  });
});

test("rejects photos without reuse metadata or from arbitrary image hosts", () => {
  for (const info of [
    { ...photoInfo, thumburl: "https://example.org/unlicensed.jpg" },
    { ...photoInfo, thumburl: "http://upload.wikimedia.org/photo.jpg" },
    { ...photoInfo, descriptionurl: "https://example.org/" },
    { ...photoInfo, extmetadata: {} },
    { ...photoInfo, extmetadata: { ...photoInfo.extmetadata, Artist: { value: "" } } },
    { ...photoInfo, extmetadata: { ...photoInfo.extmetadata, LicenseUrl: { value: "https://example.org/license" } } },
    { ...photoInfo, extmetadata: { ...photoInfo.extmetadata, LicenseUrl: { value: "https://creativecommons.org/licenses/by-nc/4.0/" } } },
  ]) assert.equal(commonsPhoto(response(info)), null);
  assert.equal(commonsPhoto({}), null);
  assert.equal(commonsPhoto({ query: { pages: { "-1": { missing: "" } } } }), null);
});
