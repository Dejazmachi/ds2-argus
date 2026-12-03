# Argus (the "Heads-up" agent): an agent that puts meaning next to the DS2 pilot data

Updated 2026-12-02 for the final rules: scored on a video, freeze at 15:15, submit by 16:30 (Dublin time). The old version is in PLAN-v1-before-final-email.md.

**One line:** Heads-up reads the pilot data through the DS2 Connector and turns it into plain answers and alerts, each with a reason, its context (what's normal) and the readings it used. It flags data it can't trust, and it answers in English, Greek, Slovenian or Romanian.

## Who it's for and what it answers

| User | Pilot | Example | What makes it useful |
| --- | --- | --- | --- |
| Farmer (main story) | Greece | "Should I water field 2 tomorrow?" gives "No. Soil is 31%, above the 25% your crop needs, and rain is forecast." | A decision instead of a chart |
| City officer | Slovenia + Romania side by side | "How does air quality this week in Murska Sobota compare with Cluj?" | Two pilots in one answer: the bonus |
| Data consumer | Any of the 15 datasets | "Which sensors look wrong or stale today?" | Quality checks with reasons |

All three use the same agent and the same tools. The question decides which datasets it reads.

## What changed and why

- **Video, not a live demo.** The phone-notification idea is dropped. The web app shows an alert feed and an ask box, which records well and is less risky.
- **The agent must run on their cluster** (the 10-point deploy bonus). So it's one container with one port, configured only by environment variables, and no database.
- **Reliability is 20 points.** No hardcoded answers: the model picks among a small set of general tools, so new questions work too.
- **Bonus.** Two pilots side by side (air quality and bikes exist in both Slovenia and Romania), plus a language switch for EN / EL / SL / RO.

## Agent design

Tools the model can call (each one goes through the Connector API with that dataset's token):

1. `list_datasets()`: name, pilot, fields, units, last update (built at startup from the catalogue)
2. `get_data(dataset, filters, time_range)`: rows, normalised to common units and timestamps
3. `summarise(dataset, field, time_range)`: min, max, mean, trend, and what's normal for this time of year
4. `quality_check(dataset)`: missing values, stale timestamps, impossible values, flat-lining sensors
5. `compare(datasetA, datasetB, field)`: side by side across pilots

The system prompt rules: answer the user's actual question first, in plain words; always give the numbers, the time and the dataset used; say "I can't tell" when the data is stale or missing; reply in the language asked.

Screen: the ask box with language picker, an answer card (decision, why, the readings, a small chart), an alerts feed with 3 to 5 alerts generated from the data on load, and a "Data used" panel that shows the Connector calls (for the video and the jury).

Stack: the Hacka template (Next.js, built as one Docker container) or a small Python FastAPI app if the sandbox examples are in Python. We decide at 09:45 after the walk-through. The image goes to GitHub Container Registry (free, public). The model key is an environment variable.

## Must-haves, nice-to-haves, cut

- **Must:** Connector client for the Greek datasets, the agent with tools 1 to 3, answer card with evidence, works on 10 different test questions.
- **Then:** quality_check, compare across Slovenia and Romania, language switch, alerts feed.
- **Bonus track:** Dockerfile + Helm values + Marketplace upload + GitHub issue.
- **Cut:** login, notifications, mobile app, Telegram, any local copies of the data.

## Day plan (Dublin time)

| Time | What | Done when |
| --- | --- | --- |
| 08:50 | Laptop ready, Teams open, Claude Code open, screen recorder tested | |
| 08:55 to 09:45 | Kick-off and walk-through. **Copy the sandbox login the moment it appears.** Note the Connector call pattern, the token step, and how CONT and the Marketplace upload work. Paste notes to Claude. | We can call one dataset |
| 09:45 to 10:30 | T1: call every dataset once through the Connector; save the field names, units and update times into a dataset card file. Confirm the farmer story fits the real Greek data. | Dataset cards for all 15 |
| 10:30 to 12:00 | T2: Connector client + the agent with tools 1 to 3 + a basic ask box | The farmer question is answered from live Connector data |
| 12:00 to 13:00 | T3: the answer card, evidence panel, chart, alerts feed | Demo path works end to end |
| 13:00 to 13:20 | Clinic: ask about image registry, Helm values and how they pass the model key | Packaging questions answered |
| 13:20 to 14:15 | T4: quality_check, compare (Slovenia vs Romania), language switch | Both bonuses work |
| 14:15 to 15:15 | T5: Dockerfile, push the image, Helm values from the DS2 template. Run the 10-question test. | Container runs with only env vars |
| **15:15** | **Code freeze** | |
| 15:15 to 15:50 | Record the video (2 takes max), trim it | Video under 4:00 |
| 15:50 to 16:00 | Upload to Google Drive, set "anyone with the link", email edakos@atc.gr with team name and pilots used | Email sent |
| 16:00 to 16:25 | CONT package, Marketplace upload, GitHub issue with the parameters and a screenshot (no keys) | Issue open |
| 16:30 | Submissions close | |

The video comes before the chart because it's worth 40 points and the chart is a bonus. If packaging is still failing at 16:15, stop: "a video without a chart can still win."

## 10-question reliability test (run at 15:00)

1. Should I water field 2 tomorrow?
2. Which of my fields needs attention this week, and why?
3. How did irrigation relate to yield last season?
4. Compare air quality in Murska Sobota and Cluj this week.
5. Where am I most likely to find a free bike near the centre of Cluj at 18:00?
6. Which datasets have stale or suspicious readings today?
7. Same as question 1, in Greek.
8. Same as question 4, in Slovenian and in Romanian.
9. Something the data can't answer (expect "I can't tell, because...").
10. A vague question ("is everything OK?").

## Video script (target 3:45)

| Time | What's on screen | Voice |
| --- | --- | --- |
| 0:00 to 0:15 | Raw soil sensor table | "This is real soil data from a farm in Greece. A farmer can't use it. They just want to know whether to water tomorrow." |
| 0:15 to 0:35 | Heads-up home screen | "Heads-up is an agent on top of the DS2 IDT. It reads the pilot data through the Connector and puts meaning next to it: a decision, the reason, what's normal, and the readings it used." |
| 0:35 to 1:30 | Farmer question, answer card, "Data used" panel showing the Connector calls | Walk through the answer, then open the evidence: "These are the exact readings, pulled live through the Connector a second ago." |
| 1:30 to 2:15 | City officer: Murska Sobota vs Cluj air quality, side-by-side chart | "Same agent, two pilots, one answer." Then switch the language to Slovenian, then Romanian. |
| 2:15 to 2:45 | Quality check: flagged stale or impossible readings | "It also tells a data consumer which readings not to trust, and why." |
| 2:45 to 3:15 | Fast cut of 3 unscripted questions, including one it can't answer | "It's not scripted. When the data can't answer, it says so." |
| 3:15 to 3:35 | One architecture slide: Connector APIs → tools → model → answer + evidence. Packaged in CONT, uploaded to the Marketplace. | Name the model. Say plainly that we started from our own open starter template, if we did. |
| 3:35 to 3:45 | Closing line | "Data spaces share the data. Heads-up makes it make sense." |

Recording tips: 1080p, close other windows, larger browser zoom, a quiet room, record each section separately and join them, cut any loading waits.

## Risks and fallbacks

- Connector or token problems: ask DARC at once, then open a GitHub issue. Meanwhile build against the one dataset that works.
- Slow model: a smaller, faster model for the video. Cut the wait in editing, but never fake an answer.
- Packaging fails: submit the video anyway, and say in the email that the chart is in progress.
- The real Greek data doesn't support an irrigation decision: switch the main story to whichever pilot's data is richest. The tools stay the same.
