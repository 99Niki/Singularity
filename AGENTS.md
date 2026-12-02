# Instructions and constraints for the coding agent

## Project scope

- The project is in early development. Follow the live local MVP boundaries; do not
  implement deferred features or expand scope without a user request.
- Follow `SPEC.md` and keep the MVP small. Ask before expanding the agreed scope.
- Build a personal-first web app with optional collaboration, not a group-only planner.
- Start with English and one destination per trip across the five agreed US cities.
- The live local prototype may accept other provider-resolved cities as experimental
  coverage; validate the original five first and never promise complete worldwide data.
- Use a colorful, social-inspiration design that works on desktop and mobile.
- Prioritize the homepage chat → missing-preference questions → itinerary/map →
  editing flow. Defer sign-in, private account saving, collaboration, and social
  inspiration features until the core planning experience is validated.
- Ask explicitly whether budget covers flights/accommodation or destination spending.
- Refresh available route estimates after edits, but request confirmation before
  shifting user-set times. Flag conflicts and preserve manual edits.

## Language and framework

- Use TypeScript, Next.js, and React for the frontend and backend.
- Use PostgreSQL hosted on Supabase, with Drizzle for database access and migrations.
- Use Clerk for Google sign-in and email verification; do not build custom authentication.
- Introduce Clerk in the later account-backed phase, not as a prerequisite for the
  initial prototype. Do not expose private saved trips or sharing without authentication.
- Keep code readable and components small. Avoid unnecessary dependencies and services.

## Security, data, and cost

- No secrets in code or Git. Keep private API keys on the backend and use environment variables.
- Keep trips private and enforce permissions on the backend/database, not just in the UI.
- Let all invited members edit trip content. Reserve trip deletion, access management,
  member removal, and ownership transfer for the owner.
- Use real travel APIs. Never invent places, reviews, social comments, prices, or travel times.
- Clearly label assumptions, estimates, missing information, and sample data.
- Respect TikTok/Instagram access restrictions and provider terms; do not promise unrestricted scraping.
- Start with a $0 prototype budget where practical. Ask before enabling paid services.
- Keep anonymous live provider endpoints local-development-only until authentication,
  durable jobs/quotas, and public-release access controls are implemented. Do not
  expose private keys, provider error bodies, or raw sensitive preference text.
- Limit AI usage while keeping saved trips viewable and manually editable after quota exhaustion.
- Preserve user edits; require confirmation before applying AI-generated replacements.

## Working practices

- Work on separate branches, not directly on `main`. Preserve existing user work.
- Do not commit, push, deploy, or publish issues unless requested.
- When implementation begins, check types, lint, builds, permissions, and key user flows.
- Check mobile layouts and keyboard accessibility. Report limitations and failures honestly.
- Keep documentation aligned with agreed plans; do not describe planned features as completed.
- Document agent assistance and user decisions honestly. Distinguish sample-data
  prototypes, planned integrations, and tested behavior; never claim unrun checks passed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
