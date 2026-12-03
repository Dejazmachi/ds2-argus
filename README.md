# Argus

**An AI agent that watches Greek farm data in DS2 and tells farmers what needs attention, and why.** Built for the DS2 Hackathon 2026 ("Make the Pilot Data Make Sense").

Argus is named after the hundred-eyed watchman of Greek myth. It reads three Greek pilot data offers through the DS2 Connector (live soil and weather sensors, irrigation seasons and crop yields for about 260 fields) and turns them into plain answers: a decision, the reason, what's normal, and the exact readings it used.

> "Did field O1.2 get more apples in the years it got more water?"
> **Not really.** 2021 got the most water (694 mm, 120% of the crop's need) and gave the fewest apples. The best years, 2024 and 2025, got middle-to-high amounts, and the trees were never short of water. (Irrigation and yield data, 2020 to 2025, read live through the Connector.)

## Who it's for

| User | Example question |
| --- | --- |
| Farmer | "Which fields in Larisa need water today, and why?" |
| Agronomist | "Did field O1.2 get more apples in the years it got more water?" |
| Data consumer | "Which soil sensors should I not trust today?" |

It answers in English, Greek, Slovenian or Romanian.

## What it watches

| Data offer | What Argus does with it |
| --- | --- |
| Greek Soil and Weather Sensor Data (hourly, live) | Soil dryness alerts (above 60 cb), sensors off the scale (190 cb and up), impossible readings, stuck or silent sensors. Fields that share one sensor are counted once. |
| Greek Irrigation Data (per field and season) | Water given in mm, and useful rain plus irrigation against the crop's need. Alerts above 130%. |
| Greek Crop Yield Data (per field and year) | Yield per stremma, joined to irrigation by field and year. |

## How it works

```
DS2 Connector APIs  ->  tools (list_datasets, get_data, summarise, quality_check, compare)  ->  Claude  ->  answer + evidence + chart
```

- **No hardcoded answers.** The model picks from a small set of general tools, so new questions work too.
- **Every answer shows its evidence.** The "Data used" panel lists each Connector call, how many rows came back, and the readings.
- **Honest when it can't tell.** If data is missing or stale, Argus says so instead of guessing.
- **One container, env vars only.** Built to run on the DS2 IDT cluster and package with CONT.

| Part | File |
| --- | --- |
| Connector client (the only file that talks to DS2) | `lib/ds2/connector.ts` |
| Sample data, used when no data offers are set | `lib/ds2/samples.ts` |
| Quality checks and daily series | `lib/ds2/quality.ts` |
| Alerts feed (rules, no model call) | `lib/agent/alerts.ts`, `app/api/alerts/route.ts` |
| Agent tools | `lib/agent/tools.ts` |
| Agent loop and prompt | `lib/agent/run.ts` |
| API: `POST /api/ask { question, lang }` | `app/api/ask/route.ts` |
| Screen: ask box, answer card, "Data used" panel | `app/page.tsx`, `app/ask-panel.tsx` |

## Run it locally

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY and the DS2 Connector settings
npm run dev                  # http://localhost:3000
```

With no key and no Connector URL it still runs: answers are mocked and data comes from samples, and the screen says so.

## Run it in Docker

```bash
docker build -t argus .
docker run --rm -p 3000:3000 --env-file .env.local argus
```

## Configuration

| Variable | What it does |
| --- | --- |
| `ANTHROPIC_API_KEY` | Model key. Empty means a mock answer. |
| `AI_MODEL` | Claude model id (default `claude-opus-5-5`). |
| `DS2_DATASETS` | Our short ids for the DS2 data offers, comma separated (for example `gr-soil,si-air`). Empty means sample data. |
| `DS2_<ID>_URL` | The offer's Endpoint, from Local Catalog > My Acquired Assets > Request Access > Transfer with Saved Agreement > Fetch Data. |
| `DS2_<ID>_TOKEN` | The offer's Authorization token from the same screen. Sent as the `Authorization` header. |
| `DS2_<ID>_NAME`, `_PILOT`, `_NOTES` | Optional: a readable name, the pilot, and what's normal for this data. |

`<ID>` is the id in capitals with dashes as underscores: `gr-soil` becomes `DS2_GR_SOIL_URL`.

Argus reads the first page of each offer to learn its fields, then pages from the newest records. It handles both paging styles seen in DS2: `{ page, pageSize, total, items }` with `fromTime` / `toTime`, and `{ data, meta: { total, limit, offset } }` with `start` / `end` (the Greek soil and weather offer, whose readings sit under `measurements` and whose fields are named in `meta.sources`). Known sensor columns get plain names, units and limits from `lib/ds2/known-columns.ts`, for example WATERMARK becomes "soil dryness" with an alert above 60 centibars.

To check what an offer accepts: `node --env-file=.env.local scripts/probe-ds2.mjs gr-soil` (prints no tokens). Some pilot data is historical, so "stale" means a sensor stopped while others in the same dataset kept reporting.

Keys and tokens never go in the repo, the Helm values, or GitHub issues.

## Package for DS2 (bonus)

Following [the official hackathon guide](https://github.com/ds2-eu/HackathonDS2):

```bash
docker build -t argus:0.1.0 .
docker save -o argus-0.1.0.tar argus:0.1.0     # image for the Marketplace upload
cd chart && zip -r argus.zip argus/            # Helm chart for the Marketplace upload
```

The chart in `chart/argus` uses the DS2 base chart, listens on port 3000 and takes its settings from `values.yaml`. Then publish it as an on-premise asset in the DS2 Module Marketplace and open the "Marketplace Published Agent argus" issue with the variable names (no values).

## Built with

- DS2 pilot data through the DS2 Connector (EDC-based)
- Claude by Anthropic
- Next.js, React, Tailwind, Recharts

Started from our own open hackathon starter template ([Hacka](https://github.com/dejazmachi/hacka)). Plan and event notes are in `docs/PLAN.md` and `docs/EVENT.md`.
