Travelers waste time turning scattered recommendations into a practical trip plan. The smallest version is one web workspace that turns a trip request and a few preference questions into an editable, day-by-day itinerary for one city.

# Singularity

**A little less planning. A lot more exploring.**

Describe a trip, answer a few questions, and turn real places into a day-by-day
itinerary you can edit.

> **Early local prototype:** run it on your own computer. There is no sign-in or
> account saving yet. **Refreshing the page clears your trip.** This is not ready
> for public deployment.

[Quick start](#quick-start) · [Plan a trip](#plan-a-trip) ·
[Troubleshooting](#troubleshooting) · [Documentation](#documentation) ·
[Development](#development)

## What you can do

- Plan a solo or group trip to **one destination**.
- Choose dates or stay flexible; plan up to **14 days**. A `0`-day request means
  a same-day visit.
- Set your budget, whether it is per person or for everyone, and what it covers.
- Go back and edit earlier answers without starting over.
- Generate an itinerary using real mapped attractions, restaurants, and other places.
- See place-specific reasons to visit, photos, hours, addresses, and official
  websites **when the sources provide them**.
- Follow the map and estimated walking/driving routes.
- Change times and durations; move, reorder, add, or remove stops; undo the last edit.

Start with **New York, Los Angeles, Chicago, San Francisco, or Las Vegas**—the
best-validated destinations. You can also plan other cities experimentally; place,
photo, and provider coverage may be incomplete.

## Quick start

### 1. Get what you need

- **Node.js 22** and npm. Check your installation with `node --version` and `npm --version`.
- **Git** and an internet connection.
- A [Gemini API key](https://aistudio.google.com/api-keys) for itinerary generation.
- A [Geoapify API key](https://myprojects.geoapify.com/) for places and routes.

Use free-tier accounts and **do not enable billing** for this prototype.
Provider quotas and model access can change. You do not need a database, Clerk,
or a locally installed AI model.

### 2. Download the project

For a new checkout:

```sh
git clone --branch dev https://github.com/99Niki/Singularity.git
cd Singularity
```

Already have the project? Open its folder in your terminal instead. Do not clone
over your existing work.

### 3. Install dependencies

```sh
npm ci
```

### 4. Add your API keys

For a **new checkout without an existing environment file**, run:

```sh
cp .env.example .env.local
```

Open `.env.local` beside `package.json` and fill in:

```dotenv
GEMINI_API_KEY=your_gemini_key
GEOAPIFY_API_KEY=your_geoapify_key
GEMINI_MODEL=gemini-3.1-flash-lite
NEXT_TELEMETRY_DISABLED=1
```

**Already using `.env` or `.env.local`? Edit that file; do not overwrite it.**
You do not need both. If both exist, `.env.local` takes priority.
Keep keys private: never commit them or add a `NEXT_PUBLIC_` prefix.

You can explore the homepage and questions without keys, but live planning needs
both provider keys.

### 5. Start the app

```sh
npm run dev -- --hostname localhost --port 3001
```

Open **[http://localhost:3001](http://localhost:3001)**.
Keep the terminal running. Use `Ctrl+C` to stop the server.
Restart it after changing API keys or other environment settings.

## Plan a trip

1. **Describe your idea.** For example:

   > A relaxed 3-day trip to New York, with flexible dates and a $500 budget per person.

2. **Answer the missing questions.** Choose solo or group; a group is asked for
   its total size, including you. Then confirm budget coverage, interests,
   transportation, and accommodation preferences.
3. **Review your answers.** Use **View previous answers → Edit**, or **Review your
   preferences** when intake is complete.
4. **Confirm the destination.** Click **Find New York** and check the city/country
   result before proceeding.
5. **Read the privacy notice.** Accept it only if you are comfortable sending the
   selected planning preferences to Gemini, then click **Create my live trip draft**.
   Do not include sensitive personal information.
6. **Open and adjust the plan.** Choose a day, explore its map, and edit stops.
   Route estimates refresh when available; your other start times are not shifted.

Photos, source-based recommendations, and website links load automatically.
Some places have no usable photo or description; missing websites are simply
omitted. Recommendations are **not traveler reviews or proof that a place is “the best.”**

Returning to the conversation preserves your open plan and manual edits. Preference
changes apply to a new draft—not silently to the current itinerary. Replacing an
opened plan with a different draft requires confirmation.

## Know the limits

- **No account saving:** refresh clears the trip. Server-side draft access expires
  after about an hour or a server restart.
- **Estimates, not reservations:** confirm hours, accessibility, prices, and group
  capacity directly with venues.
- **No verified flight/hotel prices, booking, live traffic, or transit timetables.**
  A budget guides planning; it is not a guaranteed total.
- **Incomplete source coverage:** photos and venue details can be missing or
  outdated. Embedded reviews and social-media feedback are not connected.
- **Local development only:** do not expose the app through a public deployment or
  tunnel. `npm run build` checks compilation; production-mode live planning is disabled.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| `npm` is not found | Install Node.js 22, reopen the terminal, and check `node --version` / `npm --version`. |
| A key is “not configured” | Check the spelling and values in your environment file, then restart the server. |
| Port 3001 is already in use | Use the existing server if it is this project, or choose another port such as `3002` and open that same port. |
| Next.js says another dev server is running | Use the address it prints, or stop that server in its terminal before starting another. |
| “Cross-origin requests are not permitted” | Use the exact hostname and port for your server. With the command above, use `http://localhost:3001`, not a mixture of `localhost` and `127.0.0.1`. If it persists, inspect the request/server origin rather than disabling the security check. |
| Generation fails or reaches a quota | Check provider access and free-tier limits. Your answers and open plan remain available; manual editing does not need AI. Avoid repeated retries. |
| A photo, website, or recommendation is missing | Source data may be absent or a free source may be unavailable. Missing data is not replaced with invented content. |
| Live planning returns HTTP 503 after `npm start` | Use `npm run dev` for live planning. Production endpoints are intentionally disabled. |

A Leaflet map error (`_leaflet_pos`) has also been observed during editing/navigation
and remains unresolved. See the [implementation notes](docs/live-planner.md#known-limitations).

## Documentation

| Document | Read it for |
| --- | --- |
| [README.md](README.md) | Setup, everyday use, and common problems—the starting point. |
| [Live prototype guide](docs/live-planner.md) | Current behavior, configuration, data sources, privacy, quotas, and testing limitations. |
| [Product plan](docs/product-plan.md) | What is implemented now and what comes next. |
| [Product specification](SPEC.md) | The broader proposed product requirements, **not** a list of completed features. |
| [Environment template](.env.example) | Supported configuration names; contains no real keys. |
| [CI workflow](.github/workflows/ci.yml) | GitHub Actions checks for types, lint, tests, production build, and production-safety smoke checks. |
| [Agent instructions](AGENTS.md) | Scope, security, cost, and working rules for coding agents. |

## Development

Built with **TypeScript, Next.js, React, and plain CSS**. Gemini handles scheduling;
Geoapify provides places/routes; Leaflet displays OpenStreetMap tiles. Wikimedia
sources supply optional photos and place facts.

Run the same checks locally:

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:smoke
```

`npm run test:smoke` needs a completed `npm run build`. It starts the production
server on a temporary local port, checks that the homepage renders, and confirms
that live-provider endpoints stay disabled. These checks need no API keys and do
not call live providers. Browser behavior and live provider availability still
need separate checks.

**GitHub Actions** runs the workflow on pushes, pull requests, the merge queue, and
manual runs. It separates code checks from the production build/smoke test, saves
a JUnit test report, uses pinned action versions, needs no provider keys, and does
not deploy. The improved workflow passed on its first `dev` run; branch-protection
settings still need to be configured separately.

Work on a feature branch, review changes through a pull request, and merge after
checks pass. See [development and CI](docs/live-planner.md#development-and-ci)
for commands, source layout, and recommended repository settings.

OpenCode assisted with development, tests, and documentation. Product decisions
and free-tier constraints come from the user; commits, pushes, deployments, and
paid services require explicit approval.
