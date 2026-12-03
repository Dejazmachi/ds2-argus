# DS2 Hackathon: Make the Pilot Data Make Sense

Updated 2026-12-02 from the organizers' final participant email. Times shown in Dublin time (CET minus 1 hour).

- Day: Thursday 3 December 2026, online in Microsoft Teams (link in the email)
- 08:55 meeting opens; 09:00 kick-off. **The sandbox login is shared only at the kick-off and pinned in the Teams chat. The chat closes after the kick-off, so copy the login straight away.**
- 09:15 walk-through: sandbox, shared login, Connector APIs, CONT packaging, Marketplace upload
- 09:45 build. For help, ask DARC first, then open an issue in the hackathon GitHub repo (link given at the kick-off)
- 13:00 clinic, 20 minutes, same Teams link, questions only
- 15:15 code freeze, then package the agent and record the video
- 16:30 submissions close and the day ends
- Tue 15 Dec: winners announced

## What changed from the earlier posts

- No live demo. The jury scores a video of up to 4 minutes.
- Mentors replaced by DARC and GitHub issues.
- The challenge now reads: an agent on top of the IDT that puts meaning and context next to the data, so a farmer, a city officer or a data consumer can understand and use it. Suggested ways in: data retrieval, data addition, normalisation, quality checks.

## Data

15 real datasets already acquired by the consumer Connector in the sandbox. The agent must read them through the Connector APIs, not from local copies. Each dataset has its own access token (the hackathon guide shows how).

- Greece: crop yield, irrigation, soil and weather sensors
- Slovenia (Murska Sobota): air quality, traffic, bike-hire stations, by district and street
- Romania (Cluj-Napoca): live public transport, parking, bike stations, air-quality history

Note: air quality and bike stations exist in both Slovenia and Romania, which makes a natural side-by-side comparison.

## Scoring

| Item | Points |
| --- | --- |
| Usefulness for the DS2 use cases | 40 |
| Demo video | 40 |
| Technical quality: works reliably on more than the one question in the video | 20 |
| Bonus: chart on the Marketplace by the deadline | 5 |
| Bonus: agent works when they deploy the chart | 10 |
| Bonus (size not stated): explains two pilots side by side, or answers in Greek, Slovenian and Romanian | ? |

Bring your own model and API key. If you build on existing code, say so in the video.

## Submission (by 16:30 Dublin time)

1. Video, max 4 minutes, screen + voice: the task, the data coming through the Connector APIs, the result. Upload to Google Drive or WeTransfer, set "anyone with the link", and email the link to edakos@atc.gr with the team name and the pilot data used.
2. For the bonus: package the agent in CONT and upload it to the DS2 Marketplace ("pending approval" is fine). Then open a GitHub issue titled "Marketplace Published Agent <agent name>" with the deployment parameters (env vars in the values file) and a screenshot. No API keys in the issue (they explain how to send keys privately). There's no second upload: check the chart before sending.

## Read before the day

- Explainer video: https://youtu.be/BNPLgxAsBk8
- Docs: https://ds2-eu.github.io/documentation/
- Connector guide: https://ds2-eu.github.io/documentation/guides/ds2connector/ (EDC-based: catalog, contract negotiation, then pull transfer; the sandbox has already acquired the datasets)
- CONT: https://ds2-eu.github.io/documentation/modules/CONT/ (Helm chart descriptor built on DS2 base templates, deployed on the IDT Kubernetes)
- Chart templates: https://github.com/ds2-eu/helmtemplates
