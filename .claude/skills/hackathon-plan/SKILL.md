---
name: hackathon-plan
description: Use after hackathon intake, or when Daniel wants hackathon ideas. Researches problems, generates and scores demo-first ideas, interviews him, and writes docs/PLAN.md with the demo path, must-haves and task split.
---

# Hackathon plan: from ideas to PLAN.md

Read `docs/EVENT.md` first. If it's empty, run `/hackathon-intake` or ask for the event basics. With teammates, collect ideas through `/hackathon-team` first.

## 1. Research problems, not ideas

For each theme or target prize, find 3 to 5 real problems. For each one, note:
- who suffers (a specific persona, never "everyone")
- how often it happens
- what it costs in time or money
- what people use today

Cite sources, because the pitch needs a real number. Add any problem Daniel has lived through. First-hand pain pitches best.

## 2. Generate ideas

Write 6 to 10 ideas. Each must use the target sponsor's tech in a way that is essential, and creative if possible. Give each one a one-liner: "For <persona>, who <pain>, we <solution>, shown by <wow moment>."

## 3. Write a demo path for each idea, then score it as a judge would

A demo path is the 90-second, click-by-click story: a moment of tension for the persona, then the product solving it in time order. Score each idea from 1 to 5 on:

| Criterion | Question |
| --- | --- |
| Criteria fit | Does it hit the event's judging criteria and the target prize? |
| Wow | Would a judge remember it after 20 other projects? Is it visual (map, camera, hardware, live data, a phone in hand)? |
| Impact | Is the pain concrete, with a number? |
| Feasibility | Can the core work for real in the build hours, using libraries and fake data for the rest? |
| Tech depth | Is there one genuinely hard part to talk about? |
| Fit | Does it fit the team's skills and goals? |

Use the event's own criteria and weights if it gives them. Show the top 3 in a table and recommend one. Push back on ideas that only sound good when described. Daniel or the team makes the final call.

## 4. Interview

Ask questions in small batches until nothing is unclear about:
- the persona
- the demo path
- the 3 must-have features and the nice-to-haves
- data sources (real or fixture)
- what is faked
- what is cut

Stop when you could build it without asking again.

## 5. Write PLAN.md

Fill every section of `docs/PLAN.md`. Split the tasks so each one can be built in its own lane (`scripts/lane.sh`) without touching the others. Put the shared contracts and types in T1 or T2, so every lane builds against them. Then hand off to `/hackathon-ship`.
