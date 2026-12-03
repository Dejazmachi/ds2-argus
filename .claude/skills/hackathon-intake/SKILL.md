---
name: hackathon-intake
description: Use when Daniel shares a hackathon link or details. Extracts the rules, judging, prizes, deadlines and time box into docs/EVENT.md and picks target prizes.
---

# Hackathon intake

Goal: within 15 minutes of getting an event link, fill `docs/EVENT.md`. The rest of the system runs on it. Judges only see the demo, so this step is about knowing exactly what they reward.

## Steps

1. Read every event page you can reach: the main page, rules, judging criteria, prizes and tracks, sponsor challenges, schedule, FAQ, and submission requirements. Common hosts are Devpost, Luma, MLH and organizer sites. If a page needs a login, ask Daniel to paste it.
2. Fill `docs/EVENT.md`. Mark every field `confirmed (source link)` or `assumed`. Never invent a deadline or a prize.
3. Find past winners. Search Devpost for earlier editions of the same event and for each sponsor's past challenges. List 3 to 5 winners, with one line each on why they probably won.
4. For each sponsor API or tool we might use, note the docs link, the free tier or credits, the auth it needs, and any region limits.
5. Pick 1 or 2 target prizes. Rank them by fit with the team's skills, times prize value, divided by the number of likely competitors. Explain the choice in 2 sentences.
6. Work out the time box. Build hours = deadline minus start, minus sleep, minus a 15% buffer. Pick the plan size: SPRINT (under 8h), DAY (8 to 30h) or WEEKEND (over 30h). The hackathon-ship skill uses it.
7. Ask Daniel only what the pages didn't answer: team and skills, his strongest areas, problems he has lived through, his goal (prize, startup, job or learning), laptop and OS, Claude plan and API credits, and whether boilerplate is allowed.

Finish by telling Daniel the target prizes, the time box and the open questions. Then offer to start `/hackathon-plan`, or `/hackathon-team` first if he has teammates.
