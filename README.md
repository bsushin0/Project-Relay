# Relay

Relay sends the nearest qualified responder to an incident at a big event, whatever department they work for.

At a stadium, EMS, security and event staff each run their own radio and roll call. The closest person who can help might be an EMT working a parking post or an usher with CPR training, but a department-only setup sends the call to the department that owns it. Relay tracks qualifications per person instead of per department and fills each role a call needs with whoever can get there first.

This is an MVP. It runs on a made-up stadium and roster, and everything stays in the browser. Nothing reaches a real person.

## What it does

- Tap the map to place an incident and pick its type. Each type lists the roles it needs, for example an EMT or paramedic plus a second rescuer with CPR/AED for a cardiac arrest.
- Relay fills every role with a different available person. It tries the combinations of the nearest few candidates and keeps the one where help arrives soonest, so it doesn't use up the only EMT on the CPR slot.
- It shows what a department-only dispatch would have sent and how much sooner Relay gets someone there.
- People without a radio get the call in the app. On the Active tab you act as each responder's phone: accept, then on scene. Closing an incident puts its responders back in service from where the incident was.
- The Roster tab lets you put people on break or off duty and watch the next plan change.

Distances are straight-line distance times a 1.3 detour factor, and times assume a 1.3 m/s walk. They're estimates for the demo venue, not real walking routes.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # routing and state tests (Node 22's built-in test runner)
npm run build
```

Built with Next.js, React and TypeScript. No database or API keys, so it deploys to Vercel as a static site.

## Code

- `lib/routing.ts` picks who to send and estimates distance and time.
- `lib/store.ts` is the reducer for dispatching, responder updates and closing incidents.
- `lib/venue.ts` holds the demo venue, incident types and roster.
- `components/` has the map and the dispatcher console.

## What's next

- Live positions from responders' phones instead of fixed posts.
- Real walking routes on a venue map.
- Push notifications and an accept flow on the responder's own device.
- A way for supervisors to load their own roster and qualifications.
