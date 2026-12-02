# Singularity — MVP product proposal

## Project stage

**UI branch status:** development has begun on a live local prototype. See
[`docs/live-planner.md`](docs/live-planner.md) for connected features, local setup,
privacy/cost guards, and known limitations. The requirements below still describe
the intended product, not a claim that all MVP capabilities are implemented.

Singularity is in early development. This document describes the intended product,
agreed first-release scope, and proposed technical direction. It is not a record of
completed implementation or a claim that integrations are already available.

## Problem and smallest useful experience

Travelers waste time turning scattered recommendations into a practical trip plan.
The smallest useful experience is one workspace that produces a complete,
editable itinerary for a single destination from the traveler's preferences.
Collaboration is optional, not a prerequisite for planning.

## Product vision

Build a colorful, social-inspiration travel app that connects conversational planning,
real travel information, and an editable itinerary in one place. The conversation is
the starting point; the main product is the saved trip workspace, not a chat response.

A person should be able to say, “Help me plan a three-day trip to New York,” answer
a few relevant questions, and receive the full trip draft. They can refine it alone
or invite others to work on exactly the same plan without starting over.

## Planned MVP capabilities

### Core MVP boundary

The smallest deliverable is one responsive planning workspace: enter a trip request,
answer missing preference questions, generate a day-by-day itinerary, and edit it.
Support English and one destination from the five agreed cities; validate New York
first. Solo/group describes the travelers, not a requirement for shared accounts.

**In the core MVP:** conversational intake, explicit budget coverage, all-day itinerary
generation, restaurant/meal suggestions, a map with route context, manual stop/time
editing, targeted AI refinements with confirmation, and honest estimate/error states.
Real flight/hotel options are supporting information when provider access allows;
unavailable options must not block the destination itinerary. No provider data may
be fabricated to make the flow appear complete.

**Not in the core MVP:** sign-in, account-backed saving, multi-user editing, social
inspiration imports, in-app booking/payments, multi-city trips, or a public social
feed. Account saving, collaboration, and saved social links are follow-up phases
specified below; their requirements must not delay the core prototype.

### Delivery priorities

- First validate the core flow: prominent homepage chat → preference questions →
  complete itinerary → direct and conversational editing.
- Defer sign-in and account setup while validating this experience. Do not block the
  initial flow with authentication or imply that anonymous plans are privately saved
  to an account. Anonymous persistence and retention are not yet decided.
- Add account-backed saving, optional shared editing, and social inspiration after
  the core planning experience is validated. These remain planned follow-up scope,
  not requirements for the first core prototype.
- Before introducing private saved trips or sharing, implement Clerk authentication
  and backend permissions. Deferring sign-in does not authorize insecure shared access.

### 1. Account and trip setup

- Open directly to a prominent chat input near the center/top of the homepage,
  with an example such as “Help me plan a three-day trip from Chicago to New York.”
  Do not require sign-in in the initial core prototype.
- In the later account-backed phase, use Clerk Google sign-in and email verification
  for private saved trips and joining shared trips; do not build custom authentication.
- Support English and five cities: New York, Los Angeles, Chicago, San Francisco, Las Vegas.
- Validate those five cities first. The live local prototype may also resolve other
  cities through provider lookup, with experimental coverage rather than an
  unrestricted worldwide quality/availability promise.
- Plan one destination per trip. New York is the proposed initial validation city,
  with all five cities included in the intended first-release coverage.
- Collect trip length, optional dates, departure location when relevant, traveler count,
  interests, pace, transportation/accessibility needs, and accommodation preferences.
- Ask only for missing information, a few questions at a time. Allow optional answers to be skipped.
- Use conversational follow-up questions with clickable choices, free-text answers,
  and “you decide.” Skip questions already answered in the initial request.
- Offer busy, balanced, and relaxed pace choices, plus interests such as landmarks,
  food, local neighborhoods, shopping, nightlife, and nature.
- Offer quick-choice answers where useful and allow “you decide.” Keep answers as
  structured preferences so later requests such as “make it cheaper” do not require starting over.
- Let one person provide preferences for all travelers initially; do not require
  separate questionnaires from each person.
- Keep traveler count separate from the number of people collaborating.
- Allow per-person or whole-group budget input. Label currency and budget basis explicitly.
- Explicitly ask whether the budget includes flights and accommodation or only
  destination spending. Do not infer its coverage from the amount.
- Permit exploratory planning without exact dates or a confirmed hotel. Show assumptions,
  including the provisional starting area, and let users change them.
- When dates or accommodation are confirmed later, recheck affected hours, routes,
  and timing and propose adjustments rather than silently replacing the user's plan.

### 2. Complete, editable itinerary

- Generate all days at once from structured preferences and verified place candidates.
- Show each stop's name, location, reason to visit, estimated visit duration, and suggested start time.
- Show adjustable suggested time ranges, restaurant suggestions/meal breaks, and
  the transportation mode and estimated travel time between stops.
- Explain why a place is appealing and why the day's stops fit together, using
  grounded summaries rather than fabricated claims or copied review text.
- Include meal breaks and suggested transportation with API-backed travel-time estimates.
- Consider geography and available opening-hour information; flag unknown or date-dependent details.
- Let users add, remove, replace, reorder, and move stops between days.
- Support conversational refinements such as “less walking,” “more local shops,” or
  “make Day 2 more relaxed,” including targeted changes instead of full-trip rewrites.
- Present a flexible schedule rather than a rigid minute-by-minute agenda. Show
  daily visit/travel totals and warn when a day appears overpacked.
- Recalculate affected routes after edits settle. Clearly mark pending or unavailable estimates.
- Refresh travel estimates automatically when service access is available, but ask
  before shifting user-set times. Flag overlaps, opening-hour conflicts, and
  insufficient travel time instead of silently changing the user's schedule.
- Let users manually adjust stop times as well as delete, reorder, and move stops
  to another day. Keep the schedule usable when route estimates are unavailable.
- Preserve manual edits: AI regeneration creates a preview that requires confirmation.
- Reject or refresh outdated previews if the shared trip changed during generation.
- Keep an activity history and support undoing recent edits.
- Show understandable planning progress and recoverable errors while a draft is prepared.

### 3. Budget and supporting travel information

- Show separate estimate categories for accommodation, restaurants/meals, flights,
  local transportation such as subway, and experiences.
- Explain whether an estimate is per person, shared, per night, or for the whole trip.
- Do not treat unknown costs as zero or present partial totals as complete trip costs.
- Flight estimates require appropriate departure/date information and provider access.
  Missing flight data remains explicitly unavailable and does not block itinerary generation.
- Accommodation/transport suggestions may link out to providers; no in-app booking.
- Offer a small set of real flight and hotel options with external booking links
  when authorized provider data is available. Include Airbnb listings only through
  authorized access; otherwise an Airbnb search link is acceptable and must not be
  presented as a verified listing, price, or availability result.
- Suggest a small set of hotels and relevant flight or intercity rail options with
  trade-offs when data is available. Provider access and geographic coverage still
  need evaluation; unavailable suggestions must not block the core destination plan.
- Identify sample values, live quotes, and broad estimates distinctly. Account for taxes
  and fees where available; otherwise disclose exclusions.

### 4. Optional shared workspace — follow-up phase

- Trips are private by default. Owners can create and revoke invitation links.
- A recipient must sign in and explicitly accept before becoming a member.
- Warn owners that anyone holding a valid link can join. Revoking a link prevents new
  joins; removing an existing member is a separate owner action.
- All members can edit trip content and preferences and request full regeneration.
- Shared content includes dates, budgets, accommodation/transport details, inspiration,
  places, and schedules. The MVP does not have organizer-only hidden trip preferences.
- Only owners can delete the trip, manage invitations/members, or transfer ownership.
- Ownership transfer must go to an existing member and leave exactly one owner.
- Enforce permissions on the backend/database, not only in the interface.
- Share one itinerary and propagate updates to authorized members.
- Distinguish travelers from collaborators: a person can plan for several travelers
  without inviting them, or invite someone to help plan a solo trip.

### 5. Social inspiration — follow-up phase

- Save HTTPS TikTok and Instagram source links to a trip's ideas list.
- Let users associate an idea with a verified place, manually if the content cannot be accessed.
- Preserve the original source link for collaborators.
- Use official embeds only when supported and permitted. Do not require content retrieval
  for a saved link to be useful.
- A user should be able to bring a place discovered in a post into the itinerary,
  with clarification if the place cannot be identified reliably from accessible information.

## AI, travel data, and real traveler feedback

The proposed planner combines three kinds of information:

1. **An existing AI model API:** interpret requests, ask follow-up questions, organize
   verified candidates, explain recommendations, and propose changes. The model
   provider remains to be selected; a chat subscription does not imply API access.
2. **Travel data APIs:** supply real place identifiers, coordinates, available hours,
   routing and travel times, and accommodation/transport information where supported.
   Weather is a possible later enhancement, not a required first-release integration.
3. **Traveler feedback and social inspiration:** retain source links and, where access
   and licensing permit, show real review themes or social content to help people
   understand the experience of visiting a place.

TikTok and Instagram are the initial social platforms of interest. Saving a link does
not guarantee access to its video, caption, or comments. Automatic social discovery,
video understanding, and comment retrieval require separate feasibility and permission
checks and are not dependencies for the first release.

Any future feedback display should link to original sources, show dates where available,
distinguish actual quotations from AI summaries, and avoid treating a few opinions as
universal agreement. Social posts are not proof of current hours, prices, safety, or
availability. Never invent reviews or imply that inaccessible comments were analyzed.

## Intended user journey

1. Open the web app and immediately see a prominent chat box; no initial sign-in step.
2. Describe a trip, for example “Help me plan a three-day trip from Chicago to New York.”
3. Answer only missing preference questions through buttons, free text, or “you decide.”
4. Review visible assumptions and receive a complete day-by-day draft, with real
   flight/accommodation options where available and explicit unavailable states otherwise.
5. Explore the itinerary and map, budget estimates, restaurants, and transport information.
6. Edit stops and times directly or request a conversational refinement; review
   proposed AI changes and schedule adjustments before applying them.
7. In later phases, sign in to save private trips, optionally invite collaborators,
   and save TikTok/Instagram inspiration associated with places.
8. Once account-backed saving is implemented, return to the saved workspace and
   continue planning alone or together.

## Experience and design direction

- Responsive web app first, usable on desktop and mobile; English initially.
- Colorful, welcoming, social-inspiration styling rather than a plain chat interface.
- A cohesive workspace for conversational intake, day-by-day itinerary, map/route
  context, budget details, saved inspiration, and sharing controls.
- Begin with the chat input as the homepage's central focus. After generation,
  emphasize the day-by-day itinerary and map, with chat alongside on desktop and
  accessible through a tab/panel on mobile. Inspiration and sharing controls arrive
  in their follow-up phases, not as blockers for the core experience.
- Clear separation between confirmed information, estimates, assumptions, and missing data.
- Accessible controls, readable content, keyboard navigation, and helpful loading/error states.
- Personal planning must feel complete without ever creating a group or sending an invitation.

## Outside the MVP

- Native iOS/Android apps, multiple languages, or multi-city trips.
- In-app reservations, payments, ticket purchases, or guaranteed pricing/availability.
- Automatic merging of every traveler's individual preference questionnaire.
- Public trip discovery, a social feed, or direct messaging.
- Unrestricted Instagram/TikTok search, video extraction, scraping, or comment access.
- Unlimited free AI generation or a guarantee of zero-cost public operation.

Place comments, voting, presence indicators, personal notes, and individual preference
merging were discussed as possible enhancements. They are not confirmed first-release
requirements. Safe editing and undo remain core; shared activity history accompanies
the later collaboration phase.

Fabricated places, ratings, reviews, hours, routes, or quotes are unacceptable at any stage.

## Proposed language and architecture

- **Language:** TypeScript throughout the application.
- **Framework:** Next.js App Router and React for a responsive web application.
- **Backend:** Next.js server routes/services; long-running planning work must not depend
  on a browser connection remaining open.
- **Identity:** Clerk; link database users to Clerk user IDs. Trip membership lives in
  PostgreSQL, not Clerk Organizations.
- **Database:** PostgreSQL hosted on Supabase, with Drizzle queries and migrations.
- **Realtime:** evaluate authenticated Supabase Realtime with Clerk; subscribe only to
  authorized trip data. Document the selected authentication/access approach before implementation.
- **Integrations:** replaceable server-side AI, places, and routing adapters. Check
  provider coverage, licensing, caching rules, and current free-tier terms first.
- **Core entities:** users, trips, preferences, memberships, invitations, days, stops,
  inspiration links, route estimates, revisions/activity, and generation usage/jobs.
- **Cost controls:** limited AI quota, request limits, usage tracking, and provider spending
  caps where supported. Viewing/manual editing remain available after quota exhaustion;
  route refreshes may remain pending. Never silently substitute fabricated data.

## Access and planned setup

End users will access the hosted application through a browser; no installation is
intended. The initial core prototype starts without sign-in. Clerk sign-in will be
introduced for private account-backed saving and joining shared trips in a later phase.

For current development, use Node.js/npm, a local Next.js server, and private
environment-based service credentials. See [README.md](README.md) for exact local
commands and settings. PostgreSQL migrations belong to the later
account-backed persistence phase; they are not required to run the live prototype.

### Running the existing UI prototype

The runnable implementation is on `UI`. To use a separate checkout without
overwriting the current working directory:

```sh
git worktree add ../Singularity-ui-preview UI
cd ../Singularity-ui-preview
npm ci
cp .env.example .env.local
npm run dev -- --hostname 127.0.0.1 --port 3001
```

Use an unused checkout path; if `UI` is already checked out elsewhere, use that
existing checkout instead. Set Gemini/Geoapify keys in `.env.local` before using
live lookup/generation; do not overwrite an existing environment file. Open
http://localhost:3001. Live places, AI scheduling, maps, and walking/driving estimates
are connected; authentication, persistence, collaboration, and flight/hotel prices
are not. Session edits reset on refresh. Production live endpoints remain disabled.

## Budget and feasibility

Start with a $0 development/prototype budget where practical. Local development and
limited free service tiers may support early evaluation, but a reliable public app
cannot assume unlimited free AI, routing, map tiles, email delivery, or hosting.

Before implementation, evaluate current free-tier allowances, commercial-use terms,
provider approval requirements, data retention restrictions, and overage behavior.
No paid service should be enabled without approval. Use limited generation quotas
and transparent unavailable/pending states rather than silently incurring costs or
inventing data. Viewing and manual editing of saved trips should remain available
when AI quotas are exhausted; route updates may need to wait for service availability.

## Decisions still to evaluate

- AI, places, routing, map-tile, and accommodation/transport providers and their coverage.
- Feasibility of licensed review summaries and supported TikTok/Instagram embeds.
- Exact generation quotas, maximum trip size, and a sustainable public-launch budget.
- Authenticated realtime integration and the approach to concurrent edits and undo.
- Whether weather, voting, comments, or personal notes should follow the first release.
- Anonymous prototype persistence/retention and the later transition to account-backed saving.

These decisions should refine the implementation plan without changing the agreed
personal-first experience, five-city scope, or shared-editing permissions.
