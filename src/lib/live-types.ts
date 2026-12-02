export interface Place {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  categories: string[];
  openingHours: string | null;
}

export interface Destination {
  id: string;
  label: string;
  lat: number;
  lon: number;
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
