# Relay

Relay sends the nearest qualified responder to an incident at a big event, whatever department they work for.

At a stadium, EMS, security and event staff each run their own radio and roll call. The closest person who can help might be an EMT working a parking post or an usher with CPR training, but a department-only setup sends the call to the department that owns it. Relay tracks qualifications per person instead of per department and fills each role a call needs with whoever can get there first.

Everything stays in the browser. Nothing reaches a real person yet.

## Pages

- `/` is the full desktop dispatch console.
- `/responder` is what a responder would see on their phone. In this version it runs in another window on the same computer.
- `/idea` is the first version, kept as is to show the idea.
- `/mobile` is the design proposal for the Android and iPhone apps, from `docs/mobile-proposal.md`.

## What the desktop app does

- **Events:** set up as many as you need, each with its own venue, roster, departments, qualifications and incident types. A sample stadium event loads the first time.
- **Dispatch:** pick the incident type, tap the map, and Relay fills every role with a different available person, picking the combination where help arrives soonest. It shows what a department-only dispatch would have sent. Swap any pick before sending, and Relay stops you from putting one person on two roles.
- **Live calls:** timers, accept, on scene, can't take it and clear for each responder, send more help, notes, and close with an outcome. A decline puts the role back up to fill.
- **Units board** with everyone's status at a glance.
- **Roster:** search and filter, add and edit people with their post on the map, and import or export a CSV (merge or replace).
- **Incident types:** the roles each type needs and which qualifications fill them.
- **Venue:** the sample stadium, a blank grid or your own uploaded map, sized in meters, with named places.
- **Report:** totals, median time to scene and to accept, outcomes, who took the calls, the full log, CSV and JSON exports, and print.
- **Event and data:** walking speed and detour settings, department colors, backup and restore, copy the setup to a new event.
- **Responder phone view** in a second window, synced live with the console.
- **Keyboard shortcuts** and **desktop install**, so it opens in its own window and works offline once loaded.

Distances are straight-line distance times a detour factor (1.3 by default), and times assume a walking speed you set (1.3 m/s by default). They're estimates, not real walking routes.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # routing, state, CSV and report tests (Node 22's built-in test runner)
npm run build
```

Built with Next.js, React and TypeScript. No database or API keys, so it deploys to Vercel as a static site.

## Code

- `lib/routing.ts` picks who to send and estimates distance and time.
- `lib/store.ts` is the reducer for everything that changes an event.
- `lib/csv.ts` and `lib/report.ts` handle roster import and export and the after-action report.
- `lib/persist.ts` saves events in the browser and syncs the console with responder windows.
- `components/RelayApp.tsx` holds the console's tabs together.
- `mvp/` is the first version's code, used by `/idea`.
- `mobile/` holds the starting frameworks for Android (Kotlin, Compose) and iPhone (SwiftUI).

## What's next

- A server in the middle, so responders' own phones get the calls.
- Live positions from those phones while on duty.
- Real walking routes on a venue map.
- The phone apps described in `docs/mobile-proposal.md`.
