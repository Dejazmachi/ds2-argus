# Hacka

A free, ready-to-deploy starter for any hackathon, built to work with Claude Code. The idea behind it: judges only see the demo, so we plan the demo first, build only what it needs, and ship early.

> During an event, replace this README with the Devpost text (`/hackathon-ship` writes it).

## New event in 10 minutes

1. On GitHub, click **Use this template → Create a new repository** (for example `eventname-2027`). Clone it.
2. `npm install`, then `cp .env.example .env.local`. Everything runs with no keys: AI replies are mocked and data comes from fixtures.
3. `npm run dev` and open http://localhost:3000 and /demo.
4. Deploy: on [vercel.com/new](https://vercel.com/new) (free Hobby plan), import the repo and add the env vars you use. Every push to `main` redeploys.
5. Start Claude Code in the repo and run `/hackathon-intake <event link>`.

## The system

| Step | Skill | Output |
| --- | --- | --- |
| Read the event | `/hackathon-intake` | `docs/EVENT.md` |
| Teammates? | `/hackathon-team` | `docs/TEAM.md`, blind idea scoring, lanes |
| Ideas, scoring, design | `/hackathon-plan` | `docs/PLAN.md` |
| Build, test, deploy loop + pitch | `/hackathon-ship` | working app, `docs/PITCH.md` |
| Polish | `/ui-polish` | a demo that doesn't look like a template |

Parallel work: `scripts/lane.sh <name> <task-id>` creates a separate worktree and branch per task, for extra Claude agents or teammates.

## What's inside

- **Next.js 15 + React 19 + TypeScript + Tailwind v4**. API routes replace a separate backend.
- **`/api/ai`**: one streaming endpoint for Claude, OpenAI, Groq or Gemini (set `AI_PROVIDER`). Mock fallback when there's no key.
- **Supabase** client with a migration in `supabase/migrations`. Falls back to `lib/fixtures` when there are no keys.
- **Components**: AI box, loading state, file upload, camera capture, OpenStreetMap map (no key), charts.
- **`lib/config.ts`**: the product one-liner, persona, pain and before/after numbers the landing page shows.
- **CI**: lint, typecheck and build on every PR (GitHub Actions, free).

## Free accounts to have ready

GitHub, Vercel, Supabase, v0.dev, Devpost, plus at least one AI key (Anthropic, Gemini or Groq free tier, or sponsor credits).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run check` | Lint + typecheck + build (run before merging) |
| `scripts/lane.sh dan T3` | New worktree and branch `dan/T3` |
