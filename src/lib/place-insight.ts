import type { Place, PlaceInsight } from "./live-types";

// Use short source excerpts, not model knowledge or unsourced claims about quality.
export function shortPlaceDescription(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 12_000) return null;
  const text = value.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "").replace(/<[^>]*>/g, "")
    .replace(/\[\d+\]/g, "").replace(/\s+/g, " ").trim();
  if (text.length < 30) return null;
  const sentences = new Intl.Segmenter("en", { granularity: "sentence" }).segment(text);
  const selected: string[] = [];
  let length = 0;
  for (const { segment } of sentences) {
    const sentence = segment.trim();
    if (selected.length >= 3 || length + sentence.length > 800) break;
    selected.push(sentence);
    length += sentence.length + 1;
  }
  return selected.length ? selected.join(" ") : null;
}

export function providerInsight(description: unknown, place: Pick<Place, "lat" | "lon">): PlaceInsight | null {
  const text = shortPlaceDescription(description);
  return text ? {
    text,
    sourceName: "Geoapify / OpenStreetMap",
    sourceUrl: `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=17/${place.lat}/${place.lon}`,
    licenseName: "ODbL",
    licenseUrl: "https://www.openstreetmap.org/copyright",
  } : null;
}

export function wikipediaInsight(page: Record<string, unknown> | null): PlaceInsight | null {
  if (!page || page.ns !== 0 || typeof page.title !== "string") return null;
  const text = shortPlaceDescription(page.extract);
  return text ? {
    text,
    sourceName: "Wikipedia",
    sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replaceAll(" ", "_"))}`,
    licenseName: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  } : null;
}

// Frame a source's concrete draw as a visitor recommendation, not a review claim.
// Facts stay in the source text; this adds no ratings, popularity, or AI calls.
export function visitRecommendation(name: string, description: unknown): string | null {
  const text = shortPlaceDescription(description);
  if (!text) return null;
  const praise = /\b(?:best(?![- ]known)|top[- ]rated|five[- ]star|highest[- ]rated|highly recommended|everyone loves|visitors recommend|customers recommend|award[- ]winning)\b/i;
  const sentences = [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)]
    .map(({ segment }) => segment.trim()).filter((sentence) => !praise.test(sentence));
  if (!sentences.length) return null;
  const rules = [
    { pattern: /\b(?:is|are)\s+(?:(?:well|best)[ -])?known for\s+(.+)/i, intro: `Go to ${name} for ` },
    { pattern: /\bspeciali[sz]es in\s+(.+)/i, intro: `Go to ${name} for ` },
    { pattern: /\bserves\s+(.+)/i, intro: `Go to ${name} for ` },
    { pattern: /\b(?:displays|showcases|houses|exhibits|preserves|is home to)\s+(.+)/i, intro: `Visit ${name} to see ` },
    { pattern: /\bcollection (?:includes|contains|features)\s+(.+)/i, intro: `Visit ${name} to see ` },
    { pattern: /\b(?:visitors|guests|you)\s+can\s+(.+)/i, intro: `Visit ${name} to ` },
    { pattern: /\b(?:features|offers)\s+(.+)/i, intro: `Consider ${name} for ` },
    { pattern: /\bis\s+((?:the|a|an)\s+former home\b.+)/i, intro: `Visit ${name} to explore ` },
    { pattern: /\brestores\s+(.+)/i, intro: `Consider ${name} for its work restoring ` },
  ];
  const negativeOrPast = /\b(?:not|never|no longer|formerly|previously|used to|once)\b|n['’]t\b/i;
  for (const { pattern, intro } of rules) {
    for (const [index, sentence] of sentences.entries()) {
      if (negativeOrPast.test(sentence)) continue;
      const match = sentence.match(pattern);
      if (!match) continue;
      const draw = match[1].replace(/[.!?]+$/, "").trim();
      if (!draw || draw.length > 500 || /^(?:no|not)\b/i.test(draw)) continue;
      const pitch = `${intro}${draw}.`;
      // Prefer a second concrete visitor detail, not founding dates or ownership.
      const detail = sentences.find((candidate, other) => other !== index &&
        /\b(?:menu|collection|exhibits?|flavo[u]?rs?|demonstrations?|views?|designed|architecture|interactive|gardens?|workshops?|artifacts?|desserts?|equipment)\b/i.test(candidate) &&
        !negativeOrPast.test(candidate));
      return detail && pitch.length + detail.length < 900 ? `${pitch} ${detail}` : pitch;
    }
  }
  // Sparse descriptions may lack a safe visit angle: retain facts rather than
  // inventing a signature product, activity, or universal recommendation.
  return sentences.slice(0, 2).join(" ");
}
