Travelers waste time turning scattered recommendations into a practical trip plan. The smallest version is one web workspace that turns a trip request and a few preference questions into an editable, day-by-day itinerary for one city.

# Singularity

A colorful, chat-first travel planner built with **TypeScript, Next.js, and React**.
The current MVP is a **local, session-only prototype**, not a publicly deployable
service. It uses Gemini for scheduling, Geoapify for real places/routes, and Leaflet
with OpenStreetMap tiles for the map.

## What works

- Describe a trip; answer missing questions about dates/days, travelers, budget,
  pace, interests, transportation, and accommodation preferences.
- Confirm the provider-resolved city, then generate an itinerary from real
  attraction/restaurant candidates—not a fixed New York sample.
- Open a map and estimated walking/driving routes.
- Edit stop times/durations, move stops between days, reorder, add/remove places,
  and undo the last edit. AI replacements require confirmation.
- Place cards show a photo beside the title and short planning reason, followed
  by hours, the address/map link, and an official website link when available.
  Photos/websites load automatically from free sources; missing website links
  are omitted. Photos retain source/license attribution.
- Recommendations lead with a specific reason to go (such as a signature food,
  collection, or activity), based on attributed Wikipedia/provider facts—not the
  same interest-based template for every stop. Missing facts are labeled rather
  than invented; no extra AI call is needed.

**Limits:** one destination, up to 14 days per live generation; 0 means a same-day
visit. Other cities depend on provider coverage. No live flight/hotel quotes,
booking, transit timetables, live traffic, guaranteed costs/group capacity, sign-in,
database persistence, or collaboration. Opening hours can be missing/outdated.
Refreshing the browser loses the plan. See [SPEC.md](SPEC.md) for the broader plan
and [live MVP notes](docs/live-planner.md) for implemented behavior and limitations.

## Prerequisites

- **Node.js 22 LTS** and its bundled npm (recommended/tested major version).
  Next.js requires at least Node.js 20.9.
- Git to clone the repository.
- Internet access for package installation, Gemini, Geoapify, maps, and web fonts.
- Free [Gemini API](https://aistudio.google.com/api-keys) and
  [Geoapify](https://myprojects.geoapify.com/) keys for live generation.
  Keep accounts on free plans; do not enable billing. Free quotas/model access vary.

No database, Clerk account, or local AI model server is needed for the current MVP.
The homepage/intake can run without API keys; live lookup/generation cannot.

## Install and run locally

```sh
git clone --branch UI https://github.com/99Niki/Singularity.git
cd Singularity
```

copy `.env.local` to `.env`:

```dotenv
GEMINI_API_KEY=your_gemini_key
GEOAPIFY_API_KEY=your_geoapify_key
GEMINI_MODEL=gemini-3.1-flash-lite
```

Start the live local prototype:

```sh
npm run dev -- --hostname 127.0.0.1 --port 3001
```

Open **http://localhost:3001**. Restart the server after changing environment
variables. If port 3001 is occupied, choose another port and open that port.

### Production compilation and preview

```sh
npm run build
npm run start -- --hostname 127.0.0.1 --port 3001
```


## How to use it

1. Enter a request, for example:

   > A relaxed solo 2day trip to Seattle, USA, flexible dates, $500 per person.

2. Answer only the missing questions; choose dates with a calendar or keep them
   flexible. Specify whether the budget covers the whole trip or destination spending.
3. Review preferences, click **Find Seattle, USA**, and confirm the resolved city.
4. Read the privacy notice and consent before clicking **Create my live trip draft**.
5. Open the result preview. Edit stops directly and check schedule warnings.

Example result from a live development test:

```text
Seattle, WA, United States of America
2 days · Solo trip · 8 provider-listed stops

Day 1 included:
Pioneer Square
Waterfall Garden
Chuck's Hole in the Wall Barbecue
Klondike Gold Rush National Historical Park

Between-stop walking estimates: approximately 6, 6, and 7 minutes
```

This is a **past example**, not a saved itinerary or current availability claim.
Your output varies with answers, provider data, and AI generation. Times and visit
durations are estimates; confirm opening hours and accessibility with venues.

### Known issues

- Intake uses lightweight pattern matching, not AI understanding. Unrecognized
  phrasing may require an extra answer; review preferences before generation.
- A Leaflet map lifecycle error (`_leaflet_pos`) was observed during editing/
  navigation. It remains unresolved; map behavior is not fully reliable yet.

## Settings and defaults

Next.js loads `.env.local` and `.env`; `.env.local` takes precedence over `.env`.
Shell environment variables take precedence over files.

| Setting | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Unset | Required for live AI generation; server-only |
| `GEOAPIFY_API_KEY` | Unset | Required for destination/place/route lookup; server-only |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Model ID; changing it may affect cost, access, or output |
| `NEXT_TELEMETRY_DISABLED` | Unset in Next.js; `1` in the template | `1` opts out of Next.js telemetry |

There is **no `MODEL_URL` setting**. The backend calls Google's Gemini API directly;
it does not require Ollama or a local model endpoint. Never add `NEXT_PUBLIC_` to
private API keys, paste them into chat, or commit them.

Next.js defaults to port 3000; the commands above explicitly use host port 3001.
Prototype limits are currently code constants: 0–14 requested days, 10 AI attempts
and 500 Geoapify credits/day per server process, one generation at a time, 20 jobs
retained for up to one hour, and 2–10 verified places per route refresh. These are
not complete account-level spending controls and reset on process restart.

### Privacy and provider failures

Gemini's free tier may use submitted content to improve Google products. Avoid
sensitive personal information. The raw initial prompt and raw transport/
accessibility/stay answers are excluded from Gemini requests; selected other
preferences and place candidates are sent after consent.

Keys stay on the backend. Anonymous live endpoints accept localhost development
requests only, and draft access requires a random bearer token. This does not make
the prototype safe to expose publicly. Quota/provider failures show an error rather
than invented data; the existing open plan remains manually editable.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm audit
```

Unit tests need no API keys and make no provider requests. Live generation consumes
provider quota. Build success is not a claim of production deployment readiness.

### Continuous integration

GitHub Actions runs the **CI / Quality checks** job on every push and pull request,
or manually from the Actions tab. It installs dependencies with `npm ci` using
Node.js 22, then runs type checking, lint, offline tests, and a production build.
See [`.github/workflows/ci.yml`](.github/workflows/ci.yml).
The type-check command generates Next.js route types first, so it also works in a
fresh checkout without a previous development server or build.

No API keys, repository secrets, live provider calls, or deployments are used by
this workflow. Keep the `tests/` folder: CI runs those tests to catch regressions;
it does not replace them. These checks do not cover browser/mobile interactions
or live provider behavior.

Work on a feature branch, run the checks locally, then push and open a pull
request. Review the diff and CI results before merging. GitHub-hosted runner usage
is subject to your repository's GitHub Actions allowance; no paid services are
configured here.

To require CI before merging, after the workflow has run on GitHub, a repository
administrator can create a branch ruleset targeting `main` under **Settings →
Rules → Rulesets** (availability depends on the repository plan/visibility).
Require pull requests and the **Quality checks** status check, and keep force
pushes/deletions blocked. Branch enforcement is a GitHub setting, not enabled by
adding the workflow file. This change was prepared with coding-agent assistance;
no commit, push, deployment, or repository-setting change is performed automatically.

## Source layout

```text
src/
  app/                 Next.js page, layout, global styles
    api/               Destination, plan-job, and route endpoints
  components/          Intake, timing/traveler controls, live preview/editor/map
  lib/
    server/            Private provider adapters, job access, HTTP/cost guards
    live-types.ts      Shared live plan and route types
    live-validation.ts Request, AI-output, and schedule checks
    intake.ts          Local preference parsing and question definitions
tests/                 Offline intake/validation tests
docs/                  Product plan and live setup/limitations
```

No fixed sample itinerary is bundled as a fallback for live provider failures.
Clerk, PostgreSQL/Supabase, and Drizzle remain planned follow-up integrations.

## Agent use

OpenCode assisted with requirements, UI development, provider integration, tests,
and documentation. User decisions set the chat-first flow, deferred sign-in, and
free-tier constraints. [AGENTS.md](AGENTS.md) records the agent's scope, stack,
security, cost, and testing rules. Commits, pushes, deployments, and paid services
require explicit approval.
