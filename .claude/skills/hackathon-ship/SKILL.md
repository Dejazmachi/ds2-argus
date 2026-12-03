---
name: hackathon-ship
description: Use during a hackathon build. Runs the build, test and deploy loop scaled to the event length, enforces the feature freeze, and produces the pitch, demo video script, Devpost text and judge Q&A.
---

# Hackathon ship: from build to submission

Read `docs/EVENT.md` and `docs/PLAN.md`. Work out the clock from the deadline, and say how much time is left at every check-in.

## Time box by plan size (percent of build hours)

| Phase | SPRINT (under 8h) | DAY (8 to 30h) | WEEKEND (over 30h) |
| --- | --- | --- | --- |
| Skeleton: demo path clickable on fixtures, deployed | 10% | 5% | 5% |
| Build the must-haves | 50% | 50% | 50% (plus real sleep) |
| Polish and nice-to-haves | 15% | 20% | 25% |
| Feature freeze: demo video, Devpost, deck | 15% | 12% | 10% |
| Rehearse, fix only demo-breaking bugs, submit | 10% | 13% | 10% |

Announce each phase change. The freeze doesn't move: after it, no new features.

## The loop (one task per cycle, 60 to 90 minutes each)

1. Pick the next task from PLAN.md, in demo-path order.
2. Commit, then work in that task's lane (`scripts/lane.sh <name> <task-id>`). Prompt with who it's for, what it does and how it looks, then "list the steps and confirm before writing code". Run independent tasks in parallel.
3. Test the part on its own first: an API with a script, a frontend with fixtures, a backend with one row of data.
4. Open a small PR. Merge to `main` only when CI is green and the full demo path still works on the Vercel preview. `main` must always be demo-ready.
5. Deploy (merging to `main` triggers Vercel). Click through the demo path on the live URL.
6. If the same bug survives two prompts, revert and re-plan. If a feature is stuck for more than an hour (20 minutes in a SPRINT), cut it or fake it, and tell Daniel.
7. Update the task status in PLAN.md and say what's next.

Before sleeping in a DAY or WEEKEND event, start one long, clearly specified agent task in its own lane (tests, data loading, or a nice-to-have).

## Polish pass

Run `/ui-polish`.

## Pitch kit (built during the freeze, in docs/PITCH.md)

- **3-minute pitch:**
  - hook with a sourced stat or a hands-up question (20 seconds)
  - the persona and what the problem costs them (15 seconds)
  - live demo as a story, main feature first (100 seconds)
  - before and after numbers (20 seconds)
  - how it works in one diagram, naming the hard part and the sponsor tech (15 seconds)
  - what's next and why us (10 seconds)

  Scale it to the event's limit and finish 15 seconds under.
- **Demo video, 2 minutes max:** the problem and the one-liner in the first 10 seconds. Show the real product, not slides. Cut dead time. Use a voiceover from the script. Record with OBS.
- **Devpost text:** Inspiration, What it does, How we built it, Challenges, Accomplishments, What we learned, What's next. Plain words, no jargon. Update `README.md` with the same text.
- **Judge Q&A:** two-sentence answers to every question in PITCH.md. On what isn't built yet, be honest.
- **Rehearsal:** Daniel says the pitch out loud 3 times on the laptop he'll present from. Keep the recorded video one click away as a backup for the live demo.

## Submit and review

Submit at least 30 minutes before the deadline and confirm it went through. Afterwards, fill `docs/POSTMORTEM.md` and save the lessons to memory so the next hackathon starts smarter.
