export interface Place {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  categories: string[];
  openingHours: string | null;
  insight?: PlaceInsight | null;
}

export interface PlaceInsight {
  text: string;
  sourceName: "Wikipedia" | "Geoapify / OpenStreetMap";
  sourceUrl: string;
  licenseName: string;
  licenseUrl: string;
}

export interface Destination {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

export interface PlacePhoto {
  url: string;
  sourceUrl: string;
  author: string;
  license: string;
  licenseUrl: string;
}

export interface PlaceDetails {
  website: string | null;
  phone: string | null;
  email: string | null;
  photo: PlacePhoto | null;
  insight?: PlaceInsight | null;
  checkedAt: string;
}

export interface LiveStop {
  id: string;
  place: Place | null;
  title: string;
  day: number;
  time: string;
  duration: number;
  reason: string;
}

export type TravelMode = "walk" | "drive";

export interface LivePlan {
  id: string;
  destination: Destination;
  days: number;
  preferences: Record<string, string>;
  stops: LiveStop[];
  candidates: Place[];
  mode: TravelMode;
  createdAt: string;
}

export interface RouteLeg {
  from: string;
  to: string;
  minutes: number;
  meters: number;
}

export interface DayRoute {
  legs: RouteLeg[];
  // GeoJSON positions: longitude first.
  lines: [number, number][][];
  checkedAt: string;
  mode: TravelMode;
}

export interface PlanAccess {
  id: string;
  token: string;
}

export type JobResponse =
  | { status: "running"; progress: string }
  | { status: "ready"; plan: LivePlan }
  | { status: "error"; error: string };
