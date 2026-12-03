"use client"

import { useEffect, useMemo, useReducer, useState } from "react"
import { formatEta, planDispatch } from "@/mvp/lib/routing"
import { initialState, reducer, type State } from "@/mvp/lib/store"
import type { Incident, Point, Responder, Status } from "@/mvp/lib/types"
import { INCIDENT_TYPES, PLACES, incidentType, nearestPlace } from "@/mvp/lib/venue"
import { DEPT_COLOR, VenueMap } from "./VenueMap"

const KEY = "relay-demo-v1"

type Tab = "new" | "active" | "roster"

function Dept({ r }: { r: Responder }) {
  return (
    <span className="dept" style={{ borderColor: DEPT_COLOR[r.dept], color: DEPT_COLOR[r.dept] }}>
      {r.dept}
    </span>
  )
}

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })

export function Console() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [loaded, setLoaded] = useState(false)
  const [tab, setTab] = useState<Tab>("new")
  const [draft, setDraft] = useState<Point | null>(null)
  const [typeId, setTypeId] = useState(INCIDENT_TYPES[0].id)
  const [note, setNote] = useState("")

  // The demo keeps its state in this browser only.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) dispatch({ type: "load", state: JSON.parse(raw) as State })
    } catch {}
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {}
  }, [state, loaded])

  const type = incidentType(typeId)
  const plan = useMemo(() => (draft ? planDispatch(type, draft, state.roster) : null), [draft, type, state.roster])
  const open = state.incidents.filter((i) => i.status === "open")

  const send = () => {
    if (!draft || !plan) return
    dispatch({ type: "dispatch", typeId, at: draft, place: nearestPlace(draft), note: note.trim(), plan, now: Date.now() })
    setDraft(null)
    setNote("")
    setTab("active")
  }

  const pickPlace = (name: string) => {
    const p = PLACES.find((pl) => pl.name === name)
    if (p) setDraft({ ...p.at })
  }

  return (
    <div className="console">
      <section className="mapwrap" aria-label="Venue">
        <VenueMap roster={state.roster} incidents={state.incidents} draft={tab === "new" ? draft : null} slots={tab === "new" && plan ? plan.slots : []} onPick={(p) => { setDraft(p); setTab("new") }} />
        <ul className="legend">
          {(Object.keys(DEPT_COLOR) as (keyof typeof DEPT_COLOR)[]).map((d) => (
            <li key={d}>
              <i style={{ background: DEPT_COLOR[d] }} /> {d}
            </li>
          ))}
          <li><i className="ring" /> On a call</li>
          <li><i className="faded" /> Break or off</li>
        </ul>
      </section>

      <section className="panel">
        <nav className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "new"} onClick={() => setTab("new")}>New incident</button>
          <button role="tab" aria-selected={tab === "active"} onClick={() => setTab("active")}>
            Active{open.length ? ` (${open.length})` : ""}
          </button>
          <button role="tab" aria-selected={tab === "roster"} onClick={() => setTab("roster")}>Roster</button>
        </nav>

        {tab === "new" && (
          <div className="pane">
            <label className="field">
              <span>What's happening</span>
              <div className="types">
                {INCIDENT_TYPES.map((t) => (
                  <button key={t.id} className={t.id === typeId ? "chip on" : "chip"} onClick={() => setTypeId(t.id)}>
                    {t.priority === 1 && <b className="p1">P1</b>} {t.label}
                  </button>
                ))}
              </div>
            </label>

            <label className="field">
              <span>Where</span>
              <select value="" onChange={(e) => pickPlace(e.target.value)}>
                <option value="">{draft ? nearestPlace(draft) : "Tap the map, or pick a place"}</option>
                {PLACES.map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Note (optional)</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Section 104, row 12, adult male" maxLength={140} />
            </label>

            {!draft && <p className="hint">Tap the map where it's happening to see who Relay would send.</p>}

            {plan && (
              <div className="plan">
                <h3>Relay would send</h3>
                <ul>
                  {plan.slots.map((s, i) => (
                    <li key={i} className={s.pick ? "" : "gap"}>
                      <div className="need">{s.need.label}</div>
                      {s.pick ? (
                        <div className="who">
                          <strong>{s.pick.responder.name}</strong> <Dept r={s.pick.responder} />
                          <div className="meta">
                            {s.pick.matched} · {s.pick.responder.post} · {s.pick.meters} m · about {formatEta(s.pick.seconds)} · by {s.pick.responder.radio ? "radio" : "app"}
                          </div>
                        </div>
                      ) : (
                        <div className="who">Nobody available. This goes to command.</div>
                      )}
                    </li>
                  ))}
                </ul>

                <Compare plan={plan} homeDept={type.homeDept} />

                <button className="primary" onClick={send} disabled={!plan.slots.some((s) => s.pick)}>
                  Dispatch
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "active" && (
          <div className="pane">
            {state.incidents.length === 0 && <p className="hint">No incidents yet. Start one from the New incident tab.</p>}
            {state.incidents.map((inc) => (
              <IncidentCard key={inc.id} inc={inc} roster={state.roster} dispatch={dispatch} />
            ))}
          </div>
        )}

        {tab === "roster" && (
          <div className="pane">
            <p className="hint">Change who's available and watch the plan change. People on a call free up when their incident is closed.</p>
            <table className="roster">
              <thead>
                <tr><th>Name</th><th>Post</th><th>Qualifications</th><th>Status</th></tr>
              </thead>
              <tbody>
                {state.roster.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.name}</strong><br /><Dept r={r} /></td>
                    <td>{r.post}<br /><small>{r.radio ? "Radio" : "No radio, app only"}</small></td>
                    <td>{r.quals.length ? r.quals.join(", ") : <small>None</small>}</td>
                    <td>
                      {r.status === "assigned" ? (
                        <span className="badge">On a call</span>
                      ) : (
                        <select value={r.status} onChange={(e) => dispatch({ type: "setStatus", responderId: r.id, status: e.target.value as Status })} aria-label={`Status for ${r.name}`}>
                          <option value="available">Available</option>
                          <option value="break">On break</option>
                          <option value="off">Off duty</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="ghost" onClick={() => { dispatch({ type: "reset" }); setDraft(null) }}>Reset the demo</button>
          </div>
        )}
      </section>
    </div>
  )
}

function Compare({ plan, homeDept }: { plan: NonNullable<ReturnType<typeof planDispatch>>; homeDept: string }) {
  const relay = plan.firstArrival
  const dept = plan.deptOnly.firstArrival
  if (relay === null) return null
  if (dept === null)
    return <p className="compare">{homeDept} alone has nobody free for this. Relay still found help {formatEta(relay)} away.</p>
  const saved = dept - relay
  if (saved < 15) return <p className="compare same">The closest help is already in {homeDept}, so a {homeDept}-only dispatch would send the same.</p>
  return (
    <p className="compare">
      A {homeDept}-only dispatch would get someone there in about {formatEta(dept)}. Relay gets someone there in about {formatEta(relay)}, <strong>{formatEta(saved)} sooner</strong>.
    </p>
  )
}

function IncidentCard({ inc, roster, dispatch }: { inc: Incident; roster: Responder[]; dispatch: React.Dispatch<import("@/mvp/lib/store").Action> }) {
  const t = incidentType(inc.typeId)
  const name = (id: string) => roster.find((r) => r.id === id)
  return (
    <article className={`incident ${inc.status}`}>
      <header>
        <div>
          <strong>{inc.id}</strong> {t.label}
          <div className="meta">{inc.place} · {clock(inc.createdAt)}{inc.note ? ` · ${inc.note}` : ""}</div>
        </div>
        <span className={inc.status === "open" ? "badge live" : "badge"}>{inc.status === "open" ? "Open" : "Closed"}</span>
      </header>

      <ul className="assigned">
        {inc.assigned.map((a) => {
          const r = name(a.responderId)
          const next = a.state === "notified" ? "Accept" : a.state === "accepted" ? "On scene" : null
          return (
            <li key={a.responderId}>
              <div>
                <strong>{r?.name}</strong> {r && <Dept r={r} />}
                <div className="meta">{a.need} · {a.meters} m · {a.state}</div>
              </div>
              {inc.status === "open" && next && (
                <button className="small" onClick={() => dispatch({ type: "advance", incidentId: inc.id, responderId: a.responderId, now: Date.now() })} title={`Acting as ${r?.name}'s phone`}>
                  {next}
                </button>
              )}
            </li>
          )
        })}
        {inc.unfilled.map((u) => (
          <li key={u} className="gap"><div>{u}<div className="meta">Nobody available, escalated to command</div></div></li>
        ))}
      </ul>

      <details>
        <summary>Log ({inc.log.length})</summary>
        <ol className="log">
          {inc.log.map((l, i) => (
            <li key={i}><time>{clock(l.t)}</time> {l.text}</li>
          ))}
        </ol>
      </details>

      {inc.status === "open" && (
        <button className="ghost" onClick={() => dispatch({ type: "close", incidentId: inc.id, now: Date.now() })}>Close incident</button>
      )}
    </article>
  )
}
