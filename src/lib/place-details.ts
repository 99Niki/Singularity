import type { Place, PlacePhoto } from "./live-types";

export function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

// Provider values are untrusted. These links are never fetched by our server.
export function websiteUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048 || /[\u0000-\u0020\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
    if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname) ||
      /\.(?:localhost|local|internal|invalid|test)$/i.test(url.hostname)) return null;
    return url.href;
  } catch { return null; }
}

export function contactDetails(properties: unknown) {
  const p = object(properties);
  const contact = object(p.contact);
  const phone = typeof contact.phone === "string" && /^\+?[\d ().-]{5,40}$/.test(contact.phone) ? contact.phone : null;
  const email = typeof contact.email === "string" && contact.email.length <= 254 &&
    /^[a-z0-9.!#$%&'*+/=_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(contact.email) ? contact.email : null;
  return { website: websiteUrl(p.website), phone, email };
}

// Resolve exact file references, including original/thumbnail URLs, not arbitrary hosts.
export function commonsFile(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  let title = value;
  if (value.startsWith("https://commons.wikimedia.org/wiki/")) {
    try { title = decodeURIComponent(new URL(value).pathname.slice("/wiki/".length)); }
    catch { return null; }
  }
  if (/^https:\/\/(?:upload|thumb)\.wikimedia\.org\//.test(value)) {
    try {
      const url = new URL(value);
      const match = url.pathname.match(/^\/wikipedia\/commons\/(?:thumb\/)?[a-f0-9]\/[a-f0-9]{2}\/([^/]+)(?:\/[^/]+)?$/i);
      if (!match) return null;
      title = `File:${decodeURIComponent(match[1])}`;
    } catch { return null; }
  }
  return /^File:[^/\\<>|#?\u0000-\u001f]+\.(?:jpe?g|png|webp)$/i.test(title) ? title : null;
}

export function wikipediaTitle(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  let title = "";
  if (value.startsWith("en:")) title = value.slice(3);
  else if (value.startsWith("https://en.wikipedia.org/wiki/")) {
    try { title = decodeURIComponent(new URL(value).pathname.slice("/wiki/".length)); }
    catch { return null; }
  }
  return title && !/[:|#<>\u0000-\u001f]/.test(title) ? title : null;
}

export function wikipediaImage(data: unknown): string | null {
  return commonsFile(object(matchedWikipediaPage(data)?.original).source);
}

function normalizedName(value: string): string {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/\s*\([^)]*\)\s*$/u, "").replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Never take the nearest article blindly: require its name AND location to match.
export function matchedWikipediaPage(data: unknown, place?: Pick<Place, "name" | "lat" | "lon">): Record<string, unknown> | null {
  const pages = Object.values(object(object(object(data).query).pages)).map(object);
  if (!place) return pages.length === 1 && pages[0].ns === 0 ? pages[0] : null;
  const name = normalizedName(place.name);
  if (name.length < 3) return null;
  const matches = pages.filter((page) => {
    if (page.ns !== 0 || typeof page.title !== "string" || normalizedName(page.title) !== name) return false;
    if (!Array.isArray(page.coordinates)) return false;
    return page.coordinates.some((value) => {
      const coordinate = object(value);
      if (coordinate.globe !== "earth" || typeof coordinate.lat !== "number" || typeof coordinate.lon !== "number" ||
        !Number.isFinite(coordinate.lat) || !Number.isFinite(coordinate.lon) || Math.abs(coordinate.lat) > 90 || Math.abs(coordinate.lon) > 180) return false;
      const radians = Math.PI / 180;
      const dLat = (coordinate.lat - place.lat) * radians;
      const dLon = (coordinate.lon - place.lon) * radians;
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(place.lat * radians) * Math.cos(coordinate.lat * radians) * Math.sin(dLon / 2) ** 2;
      return 6_371_000 * 2 * Math.asin(Math.sqrt(Math.min(1, a))) <= 500;
    });
  });
  if (matches.length !== 1) return null;
  return matches[0];
}

export function nearbyWikipediaImage(data: unknown, place: Pick<Place, "name" | "lat" | "lon">): string | null {
  return commonsFile(object(matchedWikipediaPage(data, place)?.original).source);
}

export function wikidataImage(data: unknown, id: string): string | null {
  const entity = object(object(object(data).entities)[id]);
  const claims = object(entity.claims).P18;
  if (!Array.isArray(claims)) return null;
  const ranked = claims.map(object).filter((claim) => claim.rank !== "deprecated");
  const claim = ranked.find((item) => item.rank === "preferred") ?? ranked[0];
  const value = object(object(claim?.mainsnak).datavalue).value;
  return typeof value === "string" ? commonsFile(`File:${value}`) : null;
}

function plainText(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 4000) return null;
  const text = value.replace(/<[^>]*>/g, "").replace(/&(?:amp|quot|apos|lt|gt|nbsp);/g, (entity) =>
    ({ "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&nbsp;": " " })[entity]!)
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code: string) => {
      const point = code[0].toLowerCase() === "x" ? parseInt(code.slice(1), 16) : Number(code);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
    }).trim();
  return text || null;
}

export function commonsPhoto(data: unknown): PlacePhoto | null {
  const pages = object(object(data).query).pages;
  const page = Object.values(object(pages)).map(object)[0];
  const imageinfo = page?.imageinfo;
  const info = object(Array.isArray(imageinfo) ? imageinfo[0] : null);
  const metadata = object(info.extmetadata);
  const field = (key: string) => object(metadata[key]).value;
  const author = plainText(field("Artist"));
  const license = plainText(field("LicenseShortName"));
  const licenseUrl = websiteUrl(field("LicenseUrl"));
  const sourceUrl = websiteUrl(info.descriptionurl);
  const url = websiteUrl(info.thumburl);
  if (!author || !license || !licenseUrl || !sourceUrl || !url) return null;
  const licenseLink = new URL(licenseUrl);
  if (licenseLink.hostname !== "creativecommons.org" ||
    !/^\/(?:licenses\/by(?:-sa)?\/\d\.\d|publicdomain\/(?:zero|mark)\/1\.0)\/?$/.test(licenseLink.pathname)) return null;
  if (new URL(sourceUrl).hostname !== "commons.wikimedia.org" || !commonsFile(sourceUrl)) return null;
  if (!["upload.wikimedia.org", "thumb.wikimedia.org"].includes(new URL(url).hostname) || new URL(url).protocol !== "https:") return null;
  return { url, sourceUrl, author, license, licenseUrl };
}
