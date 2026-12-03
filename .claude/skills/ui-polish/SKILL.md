---
name: ui-polish
description: Use before a hackathon feature freeze, or when the app looks like a default template. Audits the demo path screens and applies a fast polish pass.
---

# UI polish pass (aim for 30 to 60 minutes)

Walk the demo path in `docs/PLAN.md` screen by screen. If a browser is available, use it; otherwise read the components. List fixes in priority order, ask once, then apply them.

1. **First impression:** the landing hero is the one-liner from `lib/config.ts`. Is the main action obvious, and is there a single primary color (`--primary` in `app/globals.css`)?
2. **States:** every async action has loading (`components/loading.tsx`), empty and error states. Nothing ever goes blank or freezes on stage.
3. **Speed on stage:** preload demo data and hardcode inputs that might fail live. Make the slowest call feel alive with streaming or a progress message.
4. **Visual proof of depth:** at least one of map, chart, camera, live data or a diagram is on the demo path.
5. **Consistency:** the same spacing scale, rounded corners and font sizes everywhere. Remove default Next.js leftovers and lorem ipsum.
6. **One tasteful motion:** a transition or animation on the key moment of the demo, and nowhere else.
7. **Mobile check:** if judges might hold a phone, the demo path works at 390px wide.
8. **Copy:** plain words, the persona's language, and before and after numbers visible.

Run `npm run check` after the changes.
