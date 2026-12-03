# Hacka: hackathon starter

This repo is a template. Each hackathon gets a fresh copy ("Use this template" on GitHub). Judges only see a 2 to 5 minute demo, so every decision serves the demo path in `docs/PLAN.md`.

## The system

Run the skills in order. Each writes a file the next one reads.

1. `/hackathon-intake` with the event link: writes `docs/EVENT.md` (rules, judging, prizes, time box).
2. `/hackathon-plan`: researches problems, scores ideas as a judge, interviews us, writes `docs/PLAN.md`.
3. `/hackathon-ship`: the build, test, deploy loop and the pitch kit (`docs/PITCH.md`).
4. `/hackathon-team`: when there are teammates (`docs/TEAM.md`, idea collection, lanes, standups).
5. `/ui-polish`: before feature freeze.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript + Tailwind v4. Server code goes in `app/api/*/route.ts`. No separate backend.
- `app/api/ai/route.ts`: one streaming LLM endpoint. `AI_PROVIDER` = mock | anthropic | openai | groq | gemini. It falls back to a mock when there is no key. Keep that fallback.
- `lib/supabase.ts` + `lib/data.ts`: Supabase when keys exist, `lib/fixtures` otherwise. New tables go in `supabase/migrations/NNNN_name.sql`.
- `components/`: ai-box, loading, file-upload, camera-capture, map-view (OpenStreetMap, no key), chart (recharts), and `ui/` primitives. Reuse these before adding libraries.
- Landing copy lives in `lib/config.ts`. Colors are CSS tokens in `app/globals.css`.
- shadcn/ui works if wanted: `npx shadcn@latest init` then `npx shadcn@latest add <component>`.
- Deploys on Vercel (free Hobby plan). Every push to `main` makes a live URL.

## Rules for Claude

- Before writing code for a task: list the steps and files, and wait for a yes. Keep each change to one task in `PLAN.md`.
- Build the demo path first with fixtures, then make it real one step at a time.
- Use libraries and sponsor SDKs over custom code. Fake anything that isn't the point (auth, payments, location) and note it in `PLAN.md` under "Fake or hardcoded".
- Every async UI action has a loading state and an error state. No blank screens.
- `main` must always demo. Run `npm run check` (lint + typecheck + build) before saying a task is done.
- If the same bug survives two attempts, stop and suggest reverting or cutting the feature.
- Never commit keys. Add new env vars to `.env.example` with no value.
- No login or auth unless the plan says so.
- Write plain English in UI copy and explanations. No jargon.

## Commands

- `npm run dev` runs the local server at http://localhost:3000.
- `npm run check` runs lint, typecheck and build.
- `scripts/lane.sh <name> <task-id>` creates a git worktree and branch for one task, for parallel agents or teammates.
