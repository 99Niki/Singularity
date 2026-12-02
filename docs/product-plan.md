# Singularity — first release

## Product
`SPEC.md` is the authoritative product proposal. This file summarizes the development
sequence and the current UI prototype, not completed live integrations.

An English-language, personal-first travel planner with optional collaboration.
Initial destinations: New York, Los Angeles, Chicago, San Francisco, Las Vegas.
One destination per trip. Generate the complete itinerary, not one day at a time.
Exact dates and confirmed accommodation are optional; make assumptions visible.

## Budget
Allow per-person or whole-group budget entry. Track traveler count separately from
collaborator count. Show explicitly labeled estimates for hotels, meals, flights,
local transportation, and experiences. Unavailable costs must remain unknown, not $0.

## Identity and access
Deferred until after validating chat → itinerary → editing.
Clerk: Google sign-in and email verification for private account saving and joining shared trips.
Owner-generated, revocable invite links; authenticated recipients explicitly join.
All members edit preferences, dates, accommodation, stops, and schedules and can
request complete itinerary regeneration. Only owners delete trips, manage access,
remove members, or transfer ownership. Enforce permissions on the server/database.

## Safe collaboration
AI changes are previews requiring confirmation. Use trip revisions to prevent a
stale generation from replacing newer edits. Keep history and undo. Share one trip,
not member-specific copies. Do not use last-write-wins for full-trip replacements.

## Architecture
Next.js/React/TypeScript; PostgreSQL hosted on Supabase; Drizzle migrations;
Clerk identity; authenticated Supabase Realtime integration to evaluate; server-side
AI/places/routing adapters. Secrets never go in client bundles. Evaluate Zod for
request validation and Tailwind if useful; initial UI uses plain CSS.

## Current live local prototype

The active UI now creates real provider-backed drafts rather than opening the fixed
sample below. Geoapify resolves destinations and real place candidates; Gemini
selects those candidates for the requested duration/preferences. A live map and
walking/driving estimates accompany the editable itinerary. This is local-only,
session-only development, not a publicly deployable service. See
[`live-planner.md`](live-planner.md) for setup, privacy, quotas, and missing integrations.

## Initial UI prototype (historical)
Peach/lavender travel landing page with photos and a prominent trip composer.
Scripted follow-up questions appear in a compact inline panel near the top of the
homepage, with choice buttons, free-text answers, and “you decide” where appropriate.
Limited pattern matching recognizes destination, duration, travelers, budget/basis,
flexible dates, and pace; it is not AI understanding. Budget coverage is explicitly asked.
Duration matching includes `3day`, `3 days`, and `3-day`. If missing, a numeric selector
accepts nonnegative whole-number day counts without a small preset limit; 0 is labeled
as a same-day visit. This does not expand the fixed three-day sample itinerary coverage.
Dates and duration share one timing step: choose a start/end date with native calendar
inputs, or keep dates flexible and confirm the number of days. Known duration is
prefilled rather than asked again. Date ranges count both endpoints (same-day = 1
calendar day); a different duration from the prompt is disclosed before confirmation.
Incomplete/reversed ranges cannot be submitted. Exact dates are stored separately
from the duration; no travel availability is checked.
Traveler count uses a native scrollable dropdown (1/solo through 20) with an “Other
number” input for any larger positive whole-number group size, plus an undecided
option. Counts already recognized in the prompt skip this step.

After intake, show a clickable preview of the fixed three-day New York sample.
Preferences are collected but do not personalize the sample. Other destinations and
lengths receive an explicit limitation message, not a mislabeled New York plan.
The sample editor supports time changes, day moves, reordering earlier within a day,
deletion, adding an open break, and one-step undo. Returning to the conversation
preserves edits; refresh or a confirmed new trip clears them.

Maps/routes, flights, hotels, prices, and availability are explicitly unavailable.
External map and Airbnb search links are not provider results. No automated
rescheduling or conflict detection is implemented; edits show a manual-check warning.
No sign-in, invites, profile, inspiration, or dashboard sidebar in the active UI.
No account system, database, AI generation, verified routing, or collaboration yet.

## External data and cost
Verify places through a licensed API; derive routes from routing services, not AI.
Save TikTok/Instagram source links first. Do not promise arbitrary social search,
video access, or comment retrieval. No fabricated reviews. Check embed permissions.
Verify current free-tier limits before selecting/deploying providers. Enforce AI
quotas; viewing and manual edits remain possible after exhaustion. Recomputed
travel times may remain pending when provider quotas are exhausted.

## Next implementation milestones
1. Validate the chat-first demo, mobile layout, and editing flow with the user.
2. Select approved providers and connect real structured intake, verified places,
   AI generation previews, routing, schedule conflict checks, and usage limits.
3. Decide anonymous retention; then introduce Clerk, database schema/migrations,
   authorization tests, and private persistent trips.
4. Invitations, realtime, revision checks, activity history, undo.
5. Supported social embeds and validation across all five cities.
