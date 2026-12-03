import type { Metadata } from "next"
import { Console } from "@/mvp/components/Console"
import { CASE_STUDY_URL, REPO_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "The idea | Relay",
  description: "The first version of Relay, kept as is: the idea, why it matters, and the original demo.",
}

export default function Idea() {
  return (
    <main>
      <header className="top">
        <div>
          <h1>Relay: the idea</h1>
          <p>Send the nearest qualified responder to an incident, whatever department they work for.</p>
        </div>
        <nav className="links">
          <a href="/">Open the full app</a>
          <a href="/mobile">Mobile plan</a>
          <a href={CASE_STUDY_URL}>Case study</a>
          {REPO_URL && <a href={REPO_URL}>Code</a>}
        </nav>
      </header>

      <p className="notice">
        This is the first version of Relay, kept here to show the idea. The full app, with your own events, roster, venue map,
        responder phone view and reports, is at <a href="/">the main page</a>. This demo uses a made-up stadium and roster. Distances and times are estimates. Nothing here reaches a real person,
        and everything you do stays in this browser.
      </p>

      <Console />

      <section className="about">
        <h2>Why I built this</h2>
        <p>
          At a big event, EMS, security and event staff each run their own radio and roll call. The closest person who can
          help might be an EMT working a parking post, or an usher with CPR training. Under a department-only setup the
          call goes to the department that owns it, even when someone closer could get there first.
        </p>
        <p>
          Relay tracks qualifications per person instead of per department. For each incident it fills every role the call
          needs with a different person, picking the combination where help arrives soonest. People without a radio get the
          call in the app. It comes from working as an EMT and supervising events with 60,000+ patrons.
        </p>
        <h2>How to try it</h2>
        <ol>
          <li>Pick what's happening, then tap the map where it is. The tailgate lot is a good first try.</li>
          <li>Check who Relay would send and how that compares to a department-only dispatch, then press Dispatch.</li>
          <li>On the Active tab, act as each responder's phone: accept, then mark on scene. Close the incident when it's done.</li>
          <li>On the Roster tab, put people on break and see how the next plan changes.</li>
        </ol>
      </section>

      <section className="about">
        <h2>What changed in the full app</h2>
        <ul>
          <li>Events you set up yourself: your venue map, named places, departments, qualifications and incident types.</li>
          <li>A roster you can edit or import from a spreadsheet, with posts set on the map.</li>
          <li>The dispatcher can swap any pick, send more help, add notes and close each call with an outcome.</li>
          <li>A responder phone view in its own window. Responders accept, decline or mark on scene, and a decline puts the role back up.</li>
          <li>An after-action report with measured times, outcomes and who took the calls, plus CSV and backup export.</li>
          <li>Installs as a desktop app and keeps working with no connection.</li>
        </ul>
      </section>

      <footer className="foot">Built by Sushin Bandha · first version</footer>
    </main>
  )
}
