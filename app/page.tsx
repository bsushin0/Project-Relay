import { Console } from "@/components/Console"
import { CASE_STUDY_URL, REPO_URL } from "@/lib/site"

export default function Home() {
  return (
    <main>
      <header className="top">
        <div>
          <h1>Relay</h1>
          <p>Send the nearest qualified responder to an incident, whatever department they work for.</p>
        </div>
        <nav className="links">
          <a href={CASE_STUDY_URL}>Case study</a>
          {REPO_URL && <a href={REPO_URL}>Code</a>}
        </nav>
      </header>

      <p className="notice">
        Demo with a made-up stadium and roster. Distances and times are estimates. Nothing here reaches a real person,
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

      <footer className="foot">Built by Sushin Bandha · MVP</footer>
    </main>
  )
}
