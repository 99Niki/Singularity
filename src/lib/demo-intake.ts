export type Preferences = Record<string, string>;

export const questions = [
  { key: "destination", title: "Where are we heading?", choices: ["New York", "Los Angeles", "Chicago", "San Francisco", "Las Vegas"] },
  { key: "length", title: "How many days do you have?", choices: [] },
  { key: "dates", title: "Do you have dates in mind?", choices: ["Still flexible", "You decide"] },
  { key: "travelers", title: "Who’s coming along?", choices: [] },
  { key: "budget", title: "What budget feels comfortable?", choices: ["Under $500", "$500–$1,000", "$1,000–$2,000", "You decide"] },
  { key: "basis", title: "Is that budget per person or for everyone?", choices: ["Per person", "Whole group", "You decide"] },
  { key: "coverage", title: "What should that budget cover?", choices: ["Everything, including flights & stay", "Destination spending only", "You decide"] },
  { key: "pace", title: "What’s your kind of travel day?", choices: ["See as much as possible", "A little of everything", "Slow & local", "You decide"] },
  { key: "interests", title: "What would make this trip feel like you?", choices: ["Food & local neighborhoods", "Art & landmarks", "Nature & wandering", "You decide"] },
  { key: "transport", title: "How would you like to get around? Any accessibility needs?", choices: ["Walking & public transit", "Less walking, more rides", "You decide"] },
  { key: "stay", title: "What kind of stay are you thinking?", choices: ["Hotel", "Airbnb / apartment", "Already have a place", "You decide"] },
];

export function normalizeDayCount(value: string): string | undefined {
  if (!/^\d+$/.test(value.trim())) return undefined;
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 0) return undefined;
  return `${count} ${count === 1 ? "day" : "days"}`;
}

export function normalizeTravelerCount(value: string): string | undefined {
  if (!/^\d+$/.test(value.trim())) return undefined;
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 1) return undefined;
  return count === 1 ? "Solo trip" : `${count} travelers`;
}

// UTC calendar arithmetic avoids daylight-saving changes affecting trip length.
export function dateRangeDayCount(start: string, end: string): string | undefined {
  const parse = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const milliseconds = Date.parse(`${value}T00:00:00Z`);
    if (!Number.isFinite(milliseconds) || new Date(milliseconds).toISOString().slice(0, 10) !== value) return undefined;
    return milliseconds;
  };
  const first = parse(start);
  const last = parse(end);
  if (first === undefined || last === undefined || last < first) return undefined;
  return normalizeDayCount(String((last - first) / 86_400_000 + 1));
}

// Deliberately limited pattern matching, not AI understanding.
export function parseDemoRequest(text: string): Preferences {
  const result: Preferences = {};
  const destination = text.match(/\bto\s+(new york|nyc|los angeles|chicago|san francisco|las vegas)\b/i)
    ?? text.match(/\b(new york|nyc|los angeles|san francisco|las vegas)\b/i);
  if (destination) result.destination = destination[1].toLowerCase() === "nyc" ? "New York" : destination[1].replace(/\b\w/g, (letter) => letter.toUpperCase());
  if (!destination) {
    const city = text.match(/\b(?:to|in|visit)\s+([\p{L}][\p{L}\s,'’-]*?)(?=\s+(?:for|with|on|from|during|and|at|flexible|relaxed|solo)\b|,\s*(?:flexible|budget|relaxed|solo)\b|[.!?\n$]|\s+\d|$)/iu);
    if (city) result.destination = city[1].trim();
  }
  const days = text.match(/(?<![\w.+-])(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen)\s*[-–]?\s*days?\b/i);
  if (days) {
    const words: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14 };
    const length = normalizeDayCount(String(words[days[1].toLowerCase()] ?? days[1]));
    if (length) result.length = length;
  }
  if (/\b(solo|alone)\b/i.test(text)) result.travelers = "Solo trip";
  const travelers = text.match(/\b(\d+)\s+(travelers|people|adults|friends)\b/i);
  if (travelers) {
    const count = normalizeTravelerCount(travelers[1]);
    if (count) result.travelers = count;
  }
  const budget = text.match(/\$\s?[\d,]+(?:\.\d{2})?/);
  if (budget) result.budget = budget[0];
  if (/per person/i.test(text)) result.basis = "Per person";
  if (/whole group/i.test(text)) result.basis = "Whole group";
  if (/\b(chill|relaxed|slow)\b/i.test(text)) result.pace = "Slow & local";
  if (/see as much/i.test(text)) result.pace = "See as much as possible";
  if (/flexible/i.test(text)) result.dates = "Still flexible";
  return result;
}
