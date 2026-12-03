# Live local MVP

## What is connected

- Existing conversational intake collects destination, dates/duration, travelers,
  budget amount/basis/coverage, pace, interests, transport/accessibility, and stay.
- Previous answers (including recognized prompt details) and the final preference
  review have Edit buttons. Edits preserve other answers and existing itinerary
  edits; an outdated draft is cleared, not silently applied to the current plan.
  Travel-party intake uses separate steps: solo/group → total group size → budget.
  Solo skips headcount; groups include the planner and may explicitly leave the
  count undecided. The group-size step can go back to the solo/group choice.
- Geoapify resolves the city; the user confirms the actual city/country result.
  Lookup is not hardcoded to New York or the original five validation cities.
  Other destinations are experimental and depend on provider coverage.
- Geoapify supplies real named attractions, parks, museums, and restaurants within
  10 km of the resolved city center. Results are not a comprehensive city guide.
- Gemini selects only provider-returned IDs, arranges all days, and suggests local
  start times and visit durations. The backend rejects unknown/duplicate place IDs,
  invalid schedules, missing days, and oversized drafts. Names, addresses, and
  coordinates come from Geoapify, never from generated model text.
- The result preview opens an editable itinerary. Users can change times/durations,
  move stops to any trip day, reorder, delete, add unused provider candidates, and
  undo the last stop edit. Returning to chat preserves these edits. A new AI draft
  requires confirmation before replacing the current plan.
- Leaflet displays real markers and provider-returned route geometry on OSM tiles.
  Geoapify walking/driving estimates refresh for the selected day after edits settle.
  Old estimates are hidden when place order or mode changes. Routes are cached for
  30 minutes. Basic timing/overlap checks warn without shifting user-set times.

## Setup and run

Use Node.js 22 LTS and npm (Next.js minimum: 20.9). From the `UI` checkout:

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3001
```

Create `.env.local` beside `package.json`:

```dotenv
GEMINI_API_KEY=your_private_key
GEOAPIFY_API_KEY=your_private_key
GEMINI_MODEL=gemini-3.1-flash-lite
```

Keep accounts on their free plans and do not enable billing. `.env*` files are
ignored except the empty `.env.example` template. Never add `NEXT_PUBLIC_` to these
private keys. Restart Next.js after changes. Open http://localhost:3001, describe a
trip, finish intake, confirm the resolved destination, read/accept the privacy
notice, and request a draft.

The `.env.example` also lists deferred identity/database configuration; those keys
are not required for this local planner.

## Privacy, access, and costs

- Gemini receives selected planning preferences and provider candidate data only.
  The original request, raw transport/accessibility text, and raw stay text are
  excluded. Transport is reduced to a walking/driving preference; sensitive health
  needs are not sent to Gemini or automatically guaranteed by the itinerary.
- The free Gemini tier may use content for product improvement. The user must
  explicitly consent before generation and avoid personal/sensitive details in
  preference answers. Consent is checked on the backend.
- Secrets stay server-side. Provider bodies/URLs/errors are not passed to clients.
  Responses containing plans use `Cache-Control: no-store`.
- Anonymous generation is **localhost development only**. Live endpoints reject
  production mode, non-local hostnames, and cross-origin browser requests. This is
  not production authentication: do not expose the dev server through a tunnel.
- Each draft has a random ID and separate bearer access token, checked on status and
  route requests. No public trip listings. Plans/jobs exist in process memory for
  one hour; a restart loses them. The browser retains its open plan only until refresh.
- Jobs continue in the server process if the browser disconnects, but are not durable
  background jobs. Local limits: one generation at a time, 20 retained jobs,
  10 AI attempts/day and 500 Geoapify credits/day per process; 0–14 requested days.
  A 0-day request makes one same-day itinerary. No automatic paid fallback.
- Geoapify requests are spaced to at most four starts/second in this process.
  Limits reset on restart; they are not sufficient public-release cost controls.
  Usage from other clients sharing the provider account is not included.
- Map tiles use OpenStreetMap's best-effort service with attribution, browser
  caching, and no offline/prefetch features. They do not consume Geoapify credits.
  OSM can restrict access; a production tile provider should be evaluated before
  public launch. Map, place, and route attribution must remain visible.
- Quota/provider failures show recoverable errors, not a sample itinerary.
  Already-open plans remain manually editable when routes or AI are unavailable.

## Not connected / not guaranteed

- No flight/hotel/Airbnb live inventory, quotes, reservations, or booking. Airbnb
  and external maps are search links only.
- No live traffic, subway/bus timetables, weather, ratings, reviews, or social content.
  Walking estimates are never labeled as public transit.
- Opening hours are displayed only if returned; date compatibility is not parsed
  automatically. Confirm hours, closures, accessibility, prices, and group capacity
  with venues. Provider data can be outdated.
- Budgets/traveler counts guide AI choices, but actual price data and group
  availability are absent. The app does not promise a complete cost estimate or
  that the itinerary fits the budget. Accommodation is not a verified starting point.
- No sign-in, database persistence, public deployment, collaboration, or conversational
  editing of an existing plan. Full regeneration produces a confirmable new draft;
  direct editing is available without AI.
- Known unresolved issue: a Leaflet `_leaflet_pos` lifecycle error was observed during
  editing/navigation. Core provider requests succeeded, but map behavior needs further testing.

## Provider references checked during development

- [Geoapify pricing](https://www.geoapify.com/pricing/): free 3,000 credits/day,
  no credit card required, commercial use permitted with attribution.
- [Geoapify credit costs](https://www.geoapify.com/pricing-details/): different
  APIs/results/route legs consume different amounts; credits are not trip counts.
- [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and
  [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits): free availability
  depends on model/account; actual limits must be checked in AI Studio.
- [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).

Provider terms and model availability can change. No account upgrade or billing
configuration is performed by this application.

## Checks

```sh
node --test tests/*.test.mjs
npm run lint
npm run typecheck
npm run build
npm audit
```

The build checks production compilation, not readiness for public deployment.
