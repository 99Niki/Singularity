import "server-only";
import type { Place, PlaceDetails, PlacePhoto } from "../live-types";
import { commonsFile, commonsPhoto, contactDetails, matchedWikipediaPage, object, wikidataImage, wikipediaTitle } from "../place-details";
import { providerInsight, wikipediaInsight } from "../place-insight";
import { geoRequest } from "./providers";

const globalDetails = globalThis as typeof globalThis & {
  singularityDetails?: {
    cache: Map<string, { expiresAt: number; details: PlaceDetails }>;
    pending: Map<string, Promise<PlaceDetails>>;
    day: string;
    publicRequests: number;
  };
};
const state = globalDetails.singularityDetails ??= { cache: new Map(), pending: new Map(), day: "", publicRequests: 0 };

// Fixed public API hosts only. Never follow a venue/image URL supplied by a provider.
async function publicJson(url: URL): Promise<unknown> {
  if (!["www.wikidata.org", "commons.wikimedia.org", "en.wikipedia.org"].includes(url.hostname) || url.protocol !== "https:") throw new Error("Unsupported source.");
  const day = new Date().toISOString().slice(0, 10);
  if (state.day !== day) { state.day = day; state.publicRequests = 0; }
  if (state.publicRequests >= 200) throw new Error("Free metadata limit reached.");
  state.publicRequests++;
  const response = await fetch(url, {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000),
    headers: { "User-Agent": "SingularityLocalPrototype/0.1 (https://github.com/99Niki/Singularity)" },
  });
  if (!response.ok) throw new Error("Public metadata unavailable.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Public metadata unavailable.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) throw new Error("Public metadata too large.");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function photoFromFile(title: string): Promise<PlacePhoto | null> {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query", format: "json", titles: title, prop: "imageinfo",
    iiprop: "url|extmetadata", iiurlwidth: "500",
  }).toString();
  return commonsPhoto(await publicJson(url));
}

async function loadPhoto(properties: Record<string, unknown>, wikipedia: () => Promise<Record<string, unknown> | null>): Promise<PlacePhoto | null> {
  const media = object(properties.wiki_and_media);
  const attempted = new Set<string>();
  async function tryFile(title: string | null) {
    if (!title || attempted.has(title)) return null;
    attempted.add(title);
    return photoFromFile(title);
  }
  const direct = await tryFile(commonsFile(media.wikimedia_commons) ?? commonsFile(media.image));
  if (direct) return direct;
  if (typeof media.wikidata === "string" && /^Q[1-9]\d{0,11}$/.test(media.wikidata)) {
    const url = new URL("https://www.wikidata.org/w/api.php");
    url.search = new URLSearchParams({ action: "wbgetentities", format: "json", ids: media.wikidata, props: "claims" }).toString();
    const photo = await tryFile(wikidataImage(await publicJson(url), media.wikidata));
    if (photo) return photo;
  }
  const page = await wikipedia();
  return tryFile(commonsFile(object(page?.original).source));
}

async function loadWikipedia(properties: Record<string, unknown>, place?: Pick<Place, "name" | "lat" | "lon">) {
  const article = wikipediaTitle(object(properties.wiki_and_media).wikipedia);
  if (!article && !place) return null;
  const url = new URL("https://en.wikipedia.org/w/api.php");
  const parameters: Record<string, string> = {
    action: "query", format: "json", prop: "pageimages|coordinates|extracts",
    piprop: "original", pilicense: "free", colimit: "max",
    exintro: "1", explaintext: "1", exsentences: "3", exlimit: "20",
  };
  if (article) {
    parameters.titles = article;
    parameters.redirects = "1";
  } else if (place) {
    parameters.generator = "geosearch";
    parameters.ggscoord = `${place.lat}|${place.lon}`;
    parameters.ggsradius = "500";
    parameters.ggslimit = "20";
  }
  url.search = new URLSearchParams(parameters).toString();
  const pages = await publicJson(url);
  return matchedWikipediaPage(pages, article ? undefined : place);
}

async function loadDetails(placeId: string, place?: Pick<Place, "name" | "lat" | "lon">): Promise<PlaceDetails> {
  // One existing free-tier credit. Do not request surroundings or extra features.
  const data = await geoRequest("/v2/place-details", { id: placeId, features: "details" });
  // Geoapify can re-encode the returned place_id (e.g. different centroid).
  // This is the details feature from our exact-ID request, not a name search.
  const properties = data.features?.find(({ properties: p }) => p.feature_type === "details")?.properties ?? {};
  // One matched article request supplies both the photo reference and source facts.
  let wikipediaRequest: Promise<Record<string, unknown> | null> | undefined;
  const wikipedia = () => wikipediaRequest ??= loadWikipedia(properties, place);
  // Photo failures must not hide useful contact details or break the itinerary.
  let photo: PlacePhoto | null = null;
  try { photo = await loadPhoto(properties, wikipedia); } catch { /* Explicitly unavailable, never a stock/generated photo. */ }
  let insight = place ? providerInsight(properties.description, place) : null;
  // Prefer the article's fuller 2–3 sentences; keep the provider's description
  // when no sufficiently matched article exists or the public source is unavailable.
  try { insight = wikipediaInsight(await wikipedia()) ?? insight; } catch { /* Keep source facts, never invent a recommendation. */ }
  return { ...contactDetails(properties), photo, insight, checkedAt: new Date().toISOString() };
}

export async function fetchPlaceDetails(placeId: string, place?: Pick<Place, "name" | "lat" | "lon">): Promise<PlaceDetails> {
  for (const [key, entry] of state.cache) if (entry.expiresAt < Date.now()) state.cache.delete(key);
  // Ignore older photo-only cache entries left by local hot reload.
  const signature = `place-insight-v3:${placeId}`;
  const cached = state.cache.get(signature);
  if (cached) return cached.details;
  const pending = state.pending.get(signature);
  if (pending) return pending;
  const request = loadDetails(placeId, place).then((details) => {
    if (state.cache.size >= 100) state.cache.delete(state.cache.keys().next().value!);
    state.cache.set(signature, { details, expiresAt: Date.now() + (details.photo ? 30 : 2) * 60_000 });
    return details;
  }).finally(() => state.pending.delete(signature));
  state.pending.set(signature, request);
  return request;
}
