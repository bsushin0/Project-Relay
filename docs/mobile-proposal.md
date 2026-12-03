# Relay mobile plan

Design proposal for Relay on Android and iPhone. It's meant to settle what the apps need, what it
takes to build them, and roughly what it costs, before any real build starts.

> Status: proposal. Store fees below were checked on Apple's and Google's own pages on Dec 3, 2026. Every other number is an estimate or a placeholder and is labeled that way.

## What the mobile apps are for

The desktop app is the dispatch console. Today, the responder view runs in a second browser window on
the same computer, so it only shows the idea. On a real event the responders are on their feet with
a phone, so the phone app is the piece that makes Relay real:

1. Get the call. A new assignment rings and vibrates even when the phone is locked.
2. Answer it in one tap: accept, can't take it, on scene, clear.
3. See where to go on the venue map, and how far.
4. Share where you are, only while on duty, so the nearest person gets the next call.

A later phase adds a tablet layout of the console for a supervisor walking the venue.

## Who uses it

- **Responders without a radio** (ushers, parking staff, event staff with CPR or first aid). The phone is their only way to get a call.
- **Responders with a radio** (EMS, security). The phone backs up the radio and gives the map and the timestamps.
- **Dispatchers and supervisors**, later, on a tablet.

## What each platform needs

| Need | Android | iPhone |
| --- | --- | --- |
| Call alerts when locked | Firebase Cloud Messaging, high-priority notification channel, full-screen intent for P1 calls | Apple Push Notification service, time-sensitive notifications. Critical alerts need a separate entitlement Apple must approve |
| Location while on duty | Foreground service with a persistent notification, fine location | When-in-use location with the blue indicator. No background location unless testing shows it's needed |
| Venue map | Compose Canvas drawing the same map data as the web app | SwiftUI Canvas drawing the same map data |
| Sign in to an event | Event code or QR from the dispatcher, then pick yourself on the roster | Same |
| Works with bad signal | Queue taps and send them when the connection comes back, with the time they were pressed | Same |
| Accessibility | TalkBack labels, large text | VoiceOver labels, Dynamic Type |

## Architecture

The web app keeps everything in one browser. Phones need a server in the middle that holds each
event and pushes changes out. The console and the phone apps would all talk to it.

### Options

1. **Hosted realtime database (Firebase or Supabase).** Fastest to build. Realtime updates, auth and push come mostly ready-made. Ties the data model to that vendor.
2. **Own server (Node with WebSockets, Postgres).** Most control and the easiest to move later. More to build and to keep running.
3. **Cross-platform client (React Native or Flutter) instead of two native apps.** One codebase, and React Native could reuse TypeScript from the web app. Push, background location and lock-screen alerts are the hardest parts, and they still need native code.

### Recommendation

Start with **option 1 (Supabase)** for the server, because it gives Postgres, realtime and auth
without running a server, and it can be moved to a self-hosted Postgres later. Build the phone apps
**native** (the frameworks in `mobile/`), because alerts and location are the core of this app and
are where cross-platform tools need the most native work anyway. This is a judgment call, not a
measured result, and is worth revisiting after a prototype.

### Data

The phone uses the same shapes as the web app's `lib/types.ts`: responders, incidents, assignments
and their timestamps. The models in `mobile/android/.../model/Models.kt` and
`mobile/ios/Relay/Models/Models.swift` mirror them. The `RelayService` interface in each app is the
seam the chosen backend fills in.

## Privacy and safety

- Location is shared only while the responder switches on duty, and only with that event's dispatchers. It stops when they go off duty or the event ends.
- Positions are stored per event and deleted after the event, unless the organizer needs them for the after-action report.
- Relay doesn't replace radio or 911. The app should say that plainly, and a call that isn't accepted in time should fall back to the radio.
- No patient details go through Relay, only the type of incident and where it is.

## Phases

| Phase | What ships | Estimate (my estimate, solo developer) |
| --- | --- | --- |
| 0. Backend | Event, roster and incident tables, realtime, event codes; console reads and writes through it | 2 to 3 weeks |
| 1. Responder app, one platform | Join, duty toggle, call alerts, accept and clear, map | 4 to 6 weeks |
| 2. Second platform | Same features on the other platform | 3 to 4 weeks |
| 3. Pilot | One real event, a small group of staff, then fixes | 2 to 3 weeks |
| 4. Tablet console | Supervisor view of the console | 3 to 4 weeks |

The week counts are rough guesses to compare phases, not a quote.

## Resources

- **People:** one developer for phases 0 to 3. A designer for a few days of map and alert design would help. An event organizer willing to pilot is the most important resource.
- **Devices:** at least one recent Android phone and one iPhone for testing alerts and location, plus an older or cheaper Android phone, since event staff use whatever they have.
- **Accounts:** Apple Developer Program, Google Play Console, a backend project (Supabase or Firebase), and a push setup on each platform.
- **Testing:** new personal Google Play accounts must run a closed test with at least 12 testers opted in for at least 14 days before production access, so the pilot group doubles as that test.

## Budget

| Item | Cost | Source |
| --- | --- | --- |
| Apple Developer Program | $99 per year | Apple's [membership details](https://developer.apple.com/programs/whats-included/) page, checked Dec 3, 2026 |
| Google Play Console registration | $25, one time | Google's [Play Console help](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) page, checked Dec 3, 2026 |
| Backend hosting during build and pilot | Placeholder: free tier expected to cover it | Estimate. Check the provider's current plans before starting |
| Backend hosting for regular events | Placeholder: to price once the number of events and responders is known | To be priced |
| Push notifications | Placeholder: expected to cost nothing beyond the accounts above | Estimate. Check before relying on it |
| Test devices | Placeholder: to price, or borrow | To be priced |
| Developer time | Phases above, times a rate to be set | Placeholder |
| Design help | Placeholder: a few days | Placeholder |

Store fees are the only confirmed figures. The rest needs real quotes before this is used to ask for money.

## Risks

- **Alerts that don't wake the phone.** Battery savers on some Android phones delay notifications. Needs testing on several brands, and a radio fallback.
- **Location accuracy inside a stadium.** GPS is poor under concrete. The app may need to rely on the responder's post, or let them tap where they are.
- **Store review.** Apple reviews apps that use location and time-sensitive alerts closely. Critical alerts need a separate approval that may not be granted.
- **Adoption.** Staff have to install it and stay on duty in the app. A pilot will show whether that works.

## Open questions

1. Supabase or Firebase, or a small own server?
2. Should responders sign in with an account, or only with an event code for the day?
3. Is a phone-only call (no radio) acceptable for P1 incidents at the pilot event?
4. Which event and organizer would pilot it, and when?
5. Who owns the location data after an event?
