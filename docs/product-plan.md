# Product plan

[Back to README](../README.md) · [Implementation guide](live-planner.md) ·
[Full product proposal](../SPEC.md)

## What Singularity is

An English-language, personal-first travel planner: describe a trip, answer missing
questions, generate a complete itinerary for one destination, and edit it yourself.
Collaboration is optional future work—not a requirement for planning a solo trip.

Start with New York, Los Angeles, Chicago, San Francisco, and Las Vegas. Other
provider-resolved cities have experimental coverage, not a worldwide availability
guarantee.

## Implemented in the local prototype

| Area | Current behavior |
| --- | --- |
| Trip intake | Recognizes some prompt details, asks missing questions, and lets users edit previous answers. Recognition uses simple patterns, not AI understanding. |
| Travelers | Solo/group choice, then group size before budget. Recognized counts skip redundant questions. Travelers are not collaborators. |
| Dates | Calendar start/end dates or flexible dates with a duration. Both endpoints count; `0` days means a same-day visit. |
| Budget | Amount, per-person/whole-group basis, and explicit coverage. No verified total-cost calculation. |
| Generation | Geoapify supplies real candidates; Gemini schedules the trip using those candidates. Live generation accepts 0–14 requested days. |
| Place cards | Photo, a specific reason to visit, hours, address/map link, and official website when available. Photos and facts are attributed; unavailable facts are not invented. |
| Map and routes | OpenStreetMap map, walking/driving estimates, and basic timing warnings. No transit timetables or automatic time shifting. |
| Editing | Change times/durations, move/reorder/delete stops, add unused provider candidates, and undo the last stop edit. |
| Replacement safety | Preference changes do not rewrite the current plan. Opening a different generated draft requires confirmation before replacing an opened plan. |
| Lifetime | Local, session-only planning. Refresh clears the trip; backend access expires. No account-backed saving. |
| Local checks | Offline tests, types, lint, production compilation, and a built-app production-safety smoke check pass locally. |
| CI workflow | GitHub Actions is configured to run the checks on pushes, pull requests, and merge-queue entries, save a test report, and use no provider keys. The improved workflow still needs its first GitHub run. |

See the [implementation guide](live-planner.md) for source coverage, safeguards,
known failures, and what has actually been tested.

## Not implemented yet

- Sign-in, private persistent trips, database-backed storage, or sharing.
- Invitations, simultaneous editing, activity history, or durable multi-step undo.
- Conversational refinement of an existing plan.
- Verified flight/hotel options, bookings/payments, or complete budget estimates.
- Embedded traveler reviews, social-media imports, or unrestricted social scraping.
- A public deployment with authentication, durable jobs, and enforceable quotas.
- Confirmed required-merge-check and branch-protection settings in GitHub.

These are **planned**, not features users can currently access.

## Development priorities

### 1. Validate the core experience

Keep improving intake → generated itinerary/map → editing. Prioritize useful
place recommendations, honest missing-data states, keyboard/mobile behavior, and
the unresolved Leaflet lifecycle issue. Validate the five agreed cities before
expanding coverage promises. Keep CI green, add checks for new behavior, and
configure required merge checks before depending on branch protection.

### 2. Make planning reliable

Evaluate targeted AI refinements with preview/confirmation, stronger schedule
checks, and an explicit retention strategy. Preserve manual edits and usable
plans when a provider or quota is unavailable.

### 3. Add private accounts and saving

Introduce Clerk for Google sign-in/email verification, PostgreSQL on Supabase, and
Drizzle migrations. Enforce permissions on the backend/database. Authentication,
durable jobs/quotas, and release access controls must precede public live-provider
access or private sharing.

### 4. Add optional collaboration

Owner-created revocable invitations; authenticated recipients explicitly join.
All members may edit trip content. Only owners manage access, remove members,
transfer ownership, or delete trips. Evaluate Supabase Realtime and revision
checks so stale AI previews cannot overwrite newer work.

### 5. Evaluate supporting travel and social features

Add provider-authorized travel options or supported social links/embeds only after
the core flow is validated. Treat unknown prices as unknown—not zero. Respect
platform restrictions; never invent reviews, comments, availability, or prices.

## Scope and decision rules

- Keep one destination per trip and exact dates/accommodation optional.
- Keep traveler count separate from account membership.
- Show budget basis and coverage explicitly; do not infer them from an amount.
- Use real provider data, label estimates, and preserve manual choices.
- Stay within free-tier constraints; ask before enabling paid services.
- Do not turn planned features into implementation claims.

The [full specification](../SPEC.md) is the authoritative product proposal.
This plan summarizes delivery priorities; it does not expand the agreed scope.

## Historical note

The earliest UI used a fixed three-day New York sample with disconnected provider
features. That sample was retired in favor of the live local planner. Historical
sample behavior is not the current product; earlier implementation details remain
available in Git history.
