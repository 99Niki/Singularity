Travelers waste time turning scattered recommendations into a practical trip plan. The smallest version is one web workspace that turns a trip request and preferences into an editable, day-by-day itinerary for one city.

# Singularity

A personal-first travel planner. Start with your own trip; optional shared editing
is planned for a later phase.

## MVP scope

- English-language web app for New York, Los Angeles, Chicago, San Francisco, and Las Vegas.
- One destination per trip; exact dates and a confirmed hotel are optional.
- Prominent homepage chat with no initial sign-in; conversational buttons, free text,
  and “you decide,” asking only for missing preferences.
- Complete itinerary with adjustable times, restaurant suggestions, and API-backed
  transportation estimates, displayed with a map and chat available alongside.
- Add, delete, reorder, and move stops between days; refresh route estimates
  automatically, but ask before shifting user-set times and flag schedule conflicts.
- Per-person or whole-group budgets with clearly labeled cost estimates.
- Explicit budget coverage: whole trip including flights/accommodation, or destination spending.
- Real flight/hotel options and external booking links where available; authorized
  Airbnb listings or a clearly labeled search link. Never invent prices or availability.
- Later phases: Clerk accounts/private saving, optional invitation-based collaboration,
  and saved TikTok/Instagram inspiration links, not unrestricted social scraping.

First validate chat → itinerary → editing. Sign-in is deferred, not replaced with
insecure sharing; anonymous persistence is still undecided.

See [SPEC.md](SPEC.md) for requirements, exclusions, and proposed setup.
See [AGENTS.md](AGENTS.md) for implementation instructions.

## Technology

TypeScript, Next.js, React, Clerk, PostgreSQL hosted on Supabase, and Drizzle.
AI, places, and routing integrations run on the backend.

## Run status

This branch is a documentation-only proposal. It does not contain a runnable app.
The initial UI prototype is on the separate `UI` branch; it has not been merged
into `main`. The proposal describes planned behavior, not completed integrations.

From a checkout of the UI branch:

```sh
npm install
npm run dev
```

Open http://localhost:3000. The current prototype uses sample data and needs no API
keys. Authentication, persistence, AI, routing, and collaboration are not connected
yet; session edits reset on refresh.

## Agent use

OpenCode was used to inspect repository branches, clarify the product requirements
through questions, and revise the proposal documentation. The user chose the
chat-first flow, deferred sign-in, and approved the planning/editing priorities.
These documentation revisions do not implement or validate live travel integrations.

[AGENTS.md](AGENTS.md) records the agent's scope, stack, security, cost, and testing
constraints. Implementation requires a separate request; commits, pushes, paid
services, and deployments also require approval.
