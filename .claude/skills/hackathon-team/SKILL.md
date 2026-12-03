---
name: hackathon-team
description: Use when Daniel has hackathon teammates. Collects everyone's ideas, scores them blind, merges them, splits roles and task lanes, avoids merge conflicts, and runs quick standups during the event.
---

# Hackathon team mode

This adds a team layer on top of intake, plan and ship. Everything stays free: one shared doc, the event Discord, GitHub and Vercel. Teammates don't need Claude or coding skills.

## 1. Team sheet

Fill `docs/TEAM.md`, with one row per person. Ask each teammate, or have Daniel paste their answers.

## 2. Collect ideas fairly

1. Share the EVENT.md summary, so every idea aims at the same criteria and prizes.
2. Silent brainstorm, 15 to 30 minutes: each person writes ideas on their own page of a shared doc without reading the others, so the loudest person doesn't set the direction. Use the format "For <persona>, who <pain>, we <solution>, shown by <wow moment>."
3. Collect all the ideas, remove names, merge duplicates, and combine ideas that fit together into stronger hybrids. Note which original ideas each hybrid came from.
4. Run the hackathon-plan research and demo paths on the top 6 to 10.

## 3. Choose together

1. Blind scoring: each person privately scores every idea from 1 to 5 on the hackathon-plan criteria and sends their scores to Claude.
2. Average the scores, add Claude's own judge-view score as one more vote, and show a table that includes the spread. A high spread means the team disagrees, so discuss that idea.
3. Each person makes a 1-minute case for their top pick. Then 10 minutes to decide: the highest average wins unless someone has a strong reason to veto it (for example, it can't be built in time). If it's still tied, the demo and pitch owner decides, because they have to sell it.
4. Keep the runner-up as plan B. If plan A is blocked at the first checkpoint, switch.

## 4. Roles

Assign roles by skill from TEAM.md. Teams of 2 to 4 combine roles.

| Role | Owns | Works with Claude by |
| --- | --- | --- |
| Lead builder | Architecture, contracts, merges to main, deploys | Claude Code in the main checkout |
| Builder(s) | One task lane each | Claude Code in their own lane |
| Design and demo owner | v0 screens, visuals, demo path, video, deck, pitch delivery | v0, plus Claude chat for copy and slides |
| Research and sponsor owner | Stats with sources, sponsor conversations, Devpost text, judge Q&A, quotes from users at the venue | Claude chat or a shared doc |

People who don't code aren't helpers. The demo and pitch decide the result, so these two roles carry about half the score.

## 5. Lanes and merge rules

- Every task in PLAN.md gets an owner and a lane. A lane is a folder or feature area, so two people never edit the same files.
- The lead builder merges the shared pieces in the first hour: types, API contracts, page layout and fixtures. Everyone builds against those, so nobody waits on anybody else.
- One branch per task, `<name>/<task-id>`, created with `scripts/lane.sh`. Each builder runs Claude Code only in their own lane.
- Pull main before each task, open small PRs, and merge at least every 90 minutes. Only the lead builder merges to `main`, and only when CI is green and the demo path works on the preview.
- The branch owner fixes their own merge conflicts. Files that change often (global styles, shared config) belong to the lead builder.

## 6. Standups

Hold a 5-minute standup every 2 to 3 hours (every hour in a SPRINT). Each person says what's done, what's next and what's blocked. Log it in TEAM.md, update the task status in PLAN.md and the time left, flag any stuck feature for a cut-or-fake decision, and post a 3-line status in the shared doc or Discord.

Checkpoints: skeleton deployed, first must-have working, feature freeze, video done, submitted. At the freeze, everyone stops coding and helps with the video, deck and rehearsal.

## 7. Pitch as a team

The best speaker presents. Hand off at most once, for example to a builder for technical questions. Everyone learns the Q&A answers. Credit everyone in the Devpost team section.

## 8. Afterwards

Everyone adds one line to POSTMORTEM.md. Save the lessons and each teammate's skills to memory.
