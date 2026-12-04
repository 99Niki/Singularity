# Live prototype guide

[Back to README](../README.md) · [Product plan](product-plan.md) ·
[Full specification](../SPEC.md)

This guide describes **the current local prototype**, not planned account,
collaboration, or booking features. For installation and a first trip, follow the
[README quick start](../README.md#quick-start).

## Contents

- [How planning works](#how-planning-works)
- [Place recommendations and photos](#place-recommendations-and-photos)
- [Configuration](#configuration)
- [Privacy and access](#privacy-and-access)
- [Free-tier limits](#free-tier-limits)
- [Known limitations](#known-limitations)
- [Development and CI](#development-and-ci)
- [Testing record](#testing-record)
- [Provider references](#provider-references)

## How planning works

1. **Intake:** simple pattern matching recognizes some prompt details. The app asks
   for missing destination, dates/duration, travelers, budget/basis/coverage, pace,
   interests, transport/accessibility, and stay preferences.
2. **Review:** previous answers, including recognized prompt details, have Edit
   buttons. Solo/group comes before group size and budget; solo skips headcount.
   Group size includes the planner and can be explicitly undecided.
3. **Destination confirmation:** Geoapify resolves city/country results. Users
   confirm a result before generation. The original five cities are the validation
   priority; other destinations are experimental.
4. **Real candidates:** Geoapify finds named attractions, parks, museums, restaurants,
   and selected additional categories within 10 km of the resolved city center.
   This is not a comprehensive guide to every place in a city.
5. **AI schedule:** Gemini selects only returned place IDs and suggests days, times,
   and durations. The backend rejects unknown/duplicate IDs, invalid schedules,
   missing days, and oversized drafts. Names/coordinates come from the provider,
   not generated model text.
6. **Review and edit:** the preview opens an itinerary with a Leaflet map. Users can
   change times/durations, reorder/move/delete stops, add unused candidates, and
   undo the last stop edit. Returning to chat preserves these edits.
7. **Route refresh:** walking/driving estimates refresh after edits settle. Outdated
   routes are hidden. Basic overlap/insufficient-travel-time warnings do not shift
   user-set times. Opening-hour compatibility is not automatically checked.

Changing preferences clears an outdated draft preview, not the opened plan.
Opening a different generated draft requires confirmation before replacing the
current opened plan and its manual edits.

## Place recommendations and photos

### What a card shows

- A photo on the left, stacked above the text on narrow screens.
- The place title and a short reason to visit.
- Provider-returned hours, or an unavailable message.
- The address linked to its location on OpenStreetMap.
- **Official website**, only when a usable provider-supplied link exists.

Phone/email panels, review panels, and manual detail-load buttons are not shown.
Venue details load automatically for the active day in a sequential client queue.
Changing days or returning to an itinerary can use cached results.

### How “why visit” text is written

Descriptions use that place's facts—not the same interests/pace sentence for every
stop. A matched English Wikipedia introduction is preferred; a Geoapify/OSM
description is the fallback. Short source text is adapted into visitor-focused
wording when it supplies a concrete draw:

> Wording pattern, not a fetched review: “Go to [venue] for [its specific draw].”

A second useful detail is included when available. The wording does not add
ratings, visitor consensus, unsupported “best” claims, signature products, or
activities absent from the source. Negative/historical facts are not turned into
current visit recommendations. Sparse descriptions may retain factual wording
instead of inventing an angle.

The small **Based on** credit links to the source and its license. Wikipedia text
uses CC BY-SA attribution; provider descriptions use OSM attribution. Raw source
facts are retained separately from the displayed recommendation. No extra Gemini
call is needed to write these pitches.

### Where photos come from

Lookup tries exact Commons file/image references and a linked Wikidata image.
Fallbacks use a linked English Wikipedia article or nearby articles within 500 m.
Nearby article discovery requires an unambiguous normalized-name match and matching
coordinates; the nearest photo is not blindly used.

Images must resolve to a Commons file with usable author/source metadata and a
supported CC BY, CC BY-SA, CC0, or public-domain-mark license. Cards retain attribution,
a license link, and a crop notice. Categories, fuzzy name-only searches, arbitrary
image hosts, and stock/generated pictures are not substitutes.

Photos and descriptions share a matched article request where possible. Missing
photos/hours/highlights have compact unavailable states; a missing website link is
omitted. Source or image failures do not rewrite the itinerary.

**Traveler reviews, ratings, and social comments are not connected.** These
recommendations are not review summaries. There is no Instagram/TikTok scraping or
paid review API.

## Configuration

Use Node.js 22 and the `dev` checkout described in the README. Next.js requires at
least Node.js 20.9. Create an environment file **before** starting the server:

```dotenv
GEMINI_API_KEY=your_private_key
GEOAPIFY_API_KEY=your_private_key
GEMINI_MODEL=gemini-3.1-flash-lite
NEXT_TELEMETRY_DISABLED=1
```

| Variable | Purpose | Required? |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server-side itinerary generation | For live generation |
| `GEOAPIFY_API_KEY` | Server-side destination/place/details/route lookup | For live planning |
| `GEMINI_MODEL` | Model ID; defaults to `gemini-3.1-flash-lite` | No |
| `NEXT_TELEMETRY_DISABLED` | Set to `1` to opt out of Next.js telemetry | No |

Next.js reads `.env.local` before `.env`; shell environment values take priority
over either file. Edit an existing file instead of overwriting it or adding a blank
override. Restart the development server after changes. Never add `NEXT_PUBLIC_`
to private keys or put real keys in Git.

Clerk/database variables in [`.env.example`](../.env.example) are commented,
deferred settings—not prerequisites. There is no `MODEL_URL`, Ollama, or local
model-server requirement.

Run:

```sh
npm ci
npm run dev -- --hostname localhost --port 3001
```

Open **http://localhost:3001**. Keep hostname and port consistent with the server
address; mixing `localhost` and `127.0.0.1` can trigger origin checks.

### Production compilation is not a public release

```sh
npm run build
npm run start -- --hostname localhost --port 3001
```

This serves the optimized UI, but live endpoints intentionally return HTTP 503 in
production mode. Use `npm run dev` for live planning. Do not disable this guard or
expose the app via a tunnel to work around it.

## Privacy and access

- Gemini receives selected planning preferences and candidate facts after explicit
  consent. The raw original prompt, raw transport/accessibility text, and raw stay
  text are excluded. Transport is reduced to a walking/driving preference.
- Google's free tier may use content to improve its products. Avoid sensitive
  personal information; accessibility needs are not automatically guaranteed by
  the itinerary.
- Keys stay on the backend. Raw provider error bodies/credential-bearing URLs are
  not returned to clients. Plan responses use `Cache-Control: no-store`.
- Live endpoints allow local development only: they reject production mode,
  non-local hosts, and cross-origin browser requests. These checks are **not**
  production authentication.
- A random draft ID and separate bearer token protect status, route, and venue-detail
  access. Detail/route requests can only use that plan's verified candidates.
- Jobs/plans live in server-process memory for about an hour; a server restart
  removes backend access. Refreshing the browser loses the current client trip.
  No account-backed saving or public trip listing exists.
- Photo/description requests use fixed Wikimedia API hosts, without arbitrary URL
  fetching or HTTP redirects. No private preference text is sent to those APIs.
  Images load directly from Wikimedia and may reveal the viewer's IP to Wikimedia;
  map tiles similarly load from OpenStreetMap.

Private persistence/sharing and public live-provider access require later
authentication, permissions, durable jobs, and enforceable quotas.

## Free-tier limits

Use free provider accounts and do not enable billing. The app does not configure
account upgrades or billing, but provider eligibility/quotas are outside its control.

| Local guard | Current limit |
| --- | --- |
| Requested duration | 0–14 days; `0` produces one same-day itinerary |
| AI attempts | 10 per day per server process |
| Geoapify credits | 500 per day per server process, shared by lookup/details/routes |
| Generation concurrency | One active generation |
| Retained jobs | At most 20; backend access lasts about one hour |
| Geoapify pacing | At most four request starts per second |
| Verified stops per route refresh | 2–10 |
| Public photo/description API requests | 200 per day per server process |
| Venue-detail endpoint concurrency | Two requests; the UI queues its own requests sequentially |

An uncached Geoapify `details` request uses one credit; other APIs/route legs can
cost more. Credits are not a count of trips.

Details are deduplicated per place and cached for 30 minutes when a photo is found,
or two minutes when missing, with at most 100 entries. Route estimates are cached
for 30 minutes. Public metadata requests also have timeouts and a response-size limit.

These counters/cache/jobs are **not durable** and reset with the process. They do
not account for other clients using the same provider account and are not adequate
public-release cost controls.

Quota/provider failures do not substitute a fictional sample itinerary.
Already-open trips remain manually editable when AI or route estimates are unavailable.

## Known limitations

- No sign-in, database persistence, sharing, collaboration, or public deployment.
- No conversational refinement of an existing plan; full regeneration creates a
  replacement draft that requires confirmation.
- No verified flight/hotel/Airbnb inventory, quotes, reservations, or booking.
  External Airbnb/map links are searches only.
- No live traffic, subway/bus timetables, weather, traveler ratings/reviews, or
  social-media content. Walking estimates are not labeled as transit travel.
- Hours are shown only when returned; date compatibility is not parsed. Confirm
  closures, hours, accessibility, prices, and capacity with venues.
- Budgets/traveler counts guide AI choices, but actual cost/capacity data is absent.
  Unknown costs are not zero, and budget compliance is not guaranteed.
- A hotel is not a verified starting point. Candidate searches cover a limited
  area; source data can be incomplete or outdated.
- A Leaflet `_leaflet_pos` lifecycle error was observed during editing/navigation.
  It remains unresolved; successful provider requests do not prove reliable map behavior.

## Development and CI

### Commands

| Command | What it does |
| --- | --- |
| `npm run dev -- --hostname localhost --port 3001` | Start local live planning |
| `npm run typecheck` | Generate Next.js route types, then run TypeScript |
| `npm run lint` | Run ESLint |
| `npm test` | Run offline tests without keys or provider requests |
| `npm run test:ci` | Run the same tests and also write `test-results.xml` |
| `npm run build` | Check production compilation; does not enable public live planning |
| `npm run test:smoke` | Start the built app and check the homepage plus production API restrictions |
| `npm audit` | Optional dependency-advisory check |

`npm run test:smoke` requires `npm run build` first. It chooses a temporary
loopback port, launches `next start`, and verifies that the homepage renders and
that live-provider routes return their intentional production-disabled response.
It does not call Gemini or Geoapify.

### Branch workflow

Use a feature branch, run the local checks, open a pull request, and review before
merging. Do not assume GitHub has checked the changes for you.

### CI workflow

The [GitHub Actions workflow](../.github/workflows/ci.yml) runs on pushes, pull
requests, merge-queue entries, and manual dispatches. It uses Node.js 22, `npm ci`,
read-only repository permissions, pinned action commit SHAs, and concurrency
cancellation for superseded runs. It needs no provider keys and does not deploy.

1. **Types, lint, and tests** installs dependencies, then runs `typecheck`, `lint`,
   and the JUnit-enabled test command. A unit-test report is uploaded even when
   tests fail.
2. **Production build and smoke check** installs dependencies, runs `build`, then
   starts that build and runs `test:smoke`.
3. **Quality checks** is a small summary job that fails unless both jobs succeeded.
   Keeping this stable name lets repository administrators require one status for
   merges.

The improved workflow passed on its first `dev` run: code checks, the production
build/smoke job, and the summary check all succeeded. That verifies this workflow
in the GitHub runner, not the repository's branch-protection settings.

After that run succeeds, a repository administrator can require **Quality checks**
and pull requests for `main` under **Settings → Rules → Rulesets** (availability
depends on the repository plan/visibility). Adding a workflow file does not enable
branch protection by itself. The merge-queue trigger only helps if a merge queue is
configured. Keep force pushes/deletions blocked.

If GitHub rejects an upload of `.github/workflows/ci.yml`, the Git credential may
need permission to write workflows. Do not share tokens or remove checks to bypass it.

### Source layout

```text
src/
  app/                 Homepage, layout, styles, and API routes
  components/          Intake, itinerary editing, place cards, and map
  lib/
    server/            Providers, job access, details, and local/quota guards
    intake.ts          Preference parsing and question definitions
    live-types.ts      Shared plan/place/route types
    live-validation.ts Preference, draft, and schedule validation
    place-details.ts   Source matching, safe links, and photo metadata checks
    place-insight.ts   Source excerpts and visitor recommendation wording
tests/                 Offline parsing, validation, access, details, and card tests
scripts/smoke.mjs      Built-app homepage and production-restriction smoke check
docs/                  Implementation guide and delivery plan
```

## Testing record

Coding-agent assistance was used to implement and check the prototype. User
decisions set the free-source-only policy, editable intake, group-size flow,
simplified place cards, and visitor-focused wording.

| Check | What was observed | What it does not prove |
| --- | --- | --- |
| Offline tests | Parsing, validation, candidate membership/access, quotas, caching, source matching, attribution, missing-data behavior, and card rendering were checked. | Live provider uptime or browser behavior. |
| Five-city spot checks | One museum candidate per original city returned details; three had usable licensed photos. Subsequent image checks returned HTTP 200 for those three. | Complete coverage of any city or every venue. |
| Online photo fallback | A matched Golden Gate Bridge article resolved to a licensed Commons photo that loaded in the browser. | Universal photo availability. |
| Place facts | A live Mmuseumm introduction described its contemporary-artifact/cabinet-of-curiosities display. | Traveler-review evidence or a ranking claim. |
| Browser fixtures | Intake edits, compact-card loading, source text/credits, missing states, and preservation of stop times were checked using labeled test data. | A full new live-AI itinerary test. |
| Responsive/accessibility checks | Compact-card HTML/CSS fit in a 390px iframe without overflow; website links had 44px targets and source links were focusable. | A full real-device or complete keyboard-accessibility audit. |
| CI automation | The improved workflow passed on its first `dev` run with separate code-check and build/smoke jobs, a saved test report, and a successful summary check. | Required-merge-check and branch-protection settings are separate repository settings and are not verified. |

Earlier browser checks also exercised a now-retired expanded contact/review panel;
those historical checks are not evidence for UI controls that no longer exist.
Visitor-pitch wording has dedicated offline tests for distinct draws, unsupported
praise, and negative/historical facts. Build success is not deployment readiness.

## Provider references

Provider terms and model availability can change; check the account dashboards
before relying on free-tier eligibility.

- [Geoapify pricing](https://www.geoapify.com/pricing/) and
  [credit costs](https://www.geoapify.com/pricing-details/).
- [Geoapify Place Details](https://apidocs.geoapify.com/docs/place-details/):
  website/contact/wiki fields are optional OSM contributor data.
- [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and
  [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).
- [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).
- [Commons reuse guidance](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia)
  and [Wikimedia API user-agent policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy).
