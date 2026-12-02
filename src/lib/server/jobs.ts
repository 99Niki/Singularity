import "server-only";
import { randomUUID, timingSafeEqual } from "node:crypto";
import type { JobResponse, LivePlan, PlanAccess } from "../live-types";
import { PlanningError, validateDraft } from "../live-validation";
import { findCandidates, findDestinations, generateDraft } from "./providers";

interface Job {
  id: string;
  token: string;
  expiresAt: number;
  result: JobResponse;
}
const globalJobs = globalThis as typeof globalThis & { singularityJobs?: Map<string, Job> };
const jobs = globalJobs.singularityJobs ??= new Map();

export function createJob(preferences: Record<string, string>, destinationId: string): PlanAccess {
  for (const [id, job] of jobs) if (job.expiresAt < Date.now()) jobs.delete(id);
  if (jobs.size >= 20) throw new PlanningError("Local job limit reached. Wait for older previews to expire.", 429);
  if ([...jobs.values()].some((job) => job.result.status === "running")) throw new PlanningError("Another draft is being prepared. Please wait before starting another.", 429);
  const job: Job = {
    id: randomUUID(), token: randomUUID(), expiresAt: Date.now() + 60 * 60_000,
    result: { status: "running", progress: "Finding real places and restaurants…" },
  };
  jobs.set(job.id, job);
  // The process continues after POST returns and is not tied to the browser's
  // request signal. In-memory jobs do not survive a server restart.
  void run(job, preferences, destinationId).catch(() => {
    job.result = { status: "error", error: "Planning failed unexpectedly. Please retry." };
  });
  return { id: job.id, token: job.token };
}

async function run(job: Job, preferences: Record<string, string>, destinationId: string) {
  try {
    const destinations = await findDestinations(preferences.destination);
    const destination = destinations.find((candidate) => candidate.id === destinationId);
    if (!destination) throw new PlanningError("Destination changed or could not be confirmed. Search again.");
    const candidates = await findCandidates(destination, preferences.interests);
    const days = Math.max(1, Number(preferences.length.split(" ")[0]));
    if (candidates.length < days * 2) throw new PlanningError("Not enough mapped places were found for this duration. Try a shorter trip or a nearby city.", 422);
    job.result = { status: "running", progress: `Organizing ${days} day${days === 1 ? "" : "s"} around your answers…` };
    // Do not transmit the raw original prompt, transport/accessibility free text,
    // or accommodation free text. Only a derived transport mode goes to Gemini.
    const aiPreferences = {
      destination: destination.label, length: preferences.length, dates: preferences.dates,
      travelers: preferences.travelers, budget: preferences.budget, basis: preferences.basis,
      coverage: preferences.coverage, pace: preferences.pace, interests: preferences.interests,
      transport: /rides|car|driv|taxi/i.test(preferences.transport) ? "Driving / fewer walking transfers" : "Compact walkable days; transit schedules unavailable",
      stay: "Accommodation not used as a verified route starting point",
    };
    const raw = await generateDraft(aiPreferences, candidates, days);
    const plan: LivePlan = {
      id: job.id, destination, days, preferences,
      stops: validateDraft(raw, candidates, days), candidates,
      mode: /rides|car|driv|taxi/i.test(preferences.transport) ? "drive" : "walk",
      createdAt: new Date().toISOString(),
    };
    job.result = { status: "ready", plan };
  } catch (error) {
    job.result = { status: "error", error: error instanceof PlanningError ? error.message : "A travel provider returned an unexpected response. Please retry." };
  }
}

export function authorizedJob(id: string, authorization: string | null): Job {
  const job = jobs.get(id);
  const token = authorization?.replace(/^Bearer /, "") ?? "";
  if (!job || job.expiresAt < Date.now() || Buffer.byteLength(token) !== Buffer.byteLength(job.token) ||
    !timingSafeEqual(Buffer.from(token), Buffer.from(job.token))) {
    throw new PlanningError("This preview expired or its access token is invalid. Create a new draft.", 404);
  }
  return job;
}
