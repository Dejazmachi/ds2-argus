# Argus

**An AI agent that watches Greek open data and warns farmers before trouble hits.** Built for the DS2 Hackathon 2026 ("Make the Pilot Data Make Sense").

Argus is named after the hundred-eyed watchman of Greek myth. It reads the DS2 pilot datasets through the DS2 Connector and turns them into plain answers: a decision, the reason, what's normal, and the exact readings it used.

> "Should I water field 2 tomorrow?"
> **No, don't water field 2 tomorrow.** Soil moisture is 31%, above the 25% tomatoes need, and 6.5 mm of rain is forecast for tomorrow. (Soil sensors and weather forecast, read a few seconds ago through the Connector.)

## Who it's for

| User | Pilot | Example question |
| --- | --- | --- |
| Farmer (main story) | Greece: soil, weather, irrigation, yield | "Which of my fields needs attention this week, and why?" |
| City officer | Slovenia (Murska Sobota) and Romania (Cluj-Napoca) | "How does air quality this week in Murska Sobota compare with Cluj?" |
| Data consumer | Any of the 15 datasets | "Which sensors look wrong or stale today?" |

It answers in English, Greek, Slovenian or Romanian.

## How it works

```
DS2 Connector APIs  ->  tools (list_datasets, get_data, summarise)  ->  Claude  ->  answer + evidence
```

- **No hardcoded answers.** The model picks from a small set of general tools, so new questions work too.
- **Every answer shows its evidence.** The "Data used" panel lists each Connector call, how many rows came back, and the readings.
- **Honest when it can't tell.** If data is missing or stale, Argus says so instead of guessing.
- **One container, env vars only.** Built to run on the DS2 IDT cluster and package with CONT.

| Part | File |
| --- | --- |
| Connector client (the only file that talks to DS2) | `lib/ds2/connector.ts` |
| Sample data, used until the live Connector is set | `lib/ds2/samples.ts` |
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
| `DS2_CONNECTOR_URL` | Base URL of the DS2 Connector. Empty means sample data. |
| `DS2_TOKEN_<DATASET_ID>` | Access token for one dataset, for example `DS2_TOKEN_GR_SOIL`. |

Keys never go in the repo or in GitHub issues.

## Built with

- DS2 pilot data through the DS2 Connector (EDC-based)
- Claude by Anthropic
- Next.js, React, Tailwind, Recharts

Started from our own open hackathon starter template ([Hacka](https://github.com/dejazmachi/hacka)). Plan and event notes are in `docs/PLAN.md` and `docs/EVENT.md`.
