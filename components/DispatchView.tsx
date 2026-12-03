"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { candidatesFor, formatDuration, formatEta, overrideSlot, planDispatch } from "@/lib/routing"
import { nearestPlace } from "@/lib/seed"
import type { Action } from "@/lib/store"
import type { Candidate, Disposition, Incident, Plan, Point, Responder, Workspace } from "@/lib/types"
import { Legend, VenueMap, colorFor } from "./Map"

type Props = { ws: Workspace; dispatch: (a: Action) => void; imageUrl: string | null }
type Pane = "new" | "active" | "units"

const DISPOSITIONS: Disposition[] = ["Treated on scene", "Transported", "Refused care", "Resolved", "Unfounded", "Handed to outside agency"]

export const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

export function Dept({ ws, name }: { ws: Workspace; name: string }) {
  const c = colorFor(ws.departments, name)
  return <span className="dept" style={{ borderColor: c, color: c }}>{name}</span>
}

const isTyping = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)
}

export function DispatchView({ ws, dispatch, imageUrl }: Props) {
  const [pane, setPane] = useState<Pane>("new")
  const [draft, setDraft] = useState<Point | null>(null)
  const [typeId, setTypeId] = useState(ws.types[0]?.id ?? "")
  const [note, setNote] = useState("")
  const [overrides, setOverrides] = useState<Record<number, string | null>>({})
  const [selected, setSelected] = useState<string | null>(null)
  const noteRef = useRef<HTMLInputElement>(null)

  const type = ws.types.find((t) => t.id === typeId) ?? ws.types[0]
  useEffect(() => {
    if (!ws.types.some((t) => t.id === typeId)) setTypeId(ws.types[0]?.id ?? "")
  }, [ws.types, typeId])

  const base = useMemo(() => (draft && type ? planDispatch(type, draft, ws.roster, ws.settings) : null), [draft, type, ws.roster, ws.settings])

  // The dispatcher can swap any pick for someone else on the list.
  const plan: Plan | null = useMemo(() => {
    if (!base || !draft || !type) return null
    let p = base
    for (const [k, id] of Object.entries(overrides)) {
      const i = Number(k)
      if (id === null) p = overrideSlot(p, i, null)
      else {
        const c = candidatesFor(type.needs[i].anyOf, draft, ws.roster, ws.settings).find((x) => x.responder.id === id)
        if (c) p = overrideSlot(p, i, c)
      }
    }
    return p
  }, [base, overrides, draft, type, ws.roster, ws.settings])

  const dupes = useMemo(() => {
    if (!plan) return false
    const ids = plan.slots.flatMap((s) => (s.pick ? [s.pick.responder.id] : []))
    return new Set(ids).size !== ids.length
  }, [plan])

  const reset = () => {
    setDraft(null)
    setNote("")
    setOverrides({})
  }

  const send = () => {
    if (!draft || !plan || !type || dupes || !plan.slots.some((s) => s.pick)) return
    const before = ws.seq
    dispatch({ type: "dispatch", typeId: type.id, at: draft, place: nearestPlace(ws.venue.places, draft), note: note.trim(), plan, now: Date.now() })
    reset()
    setSelected(`INC-${String(before).padStart(3, "0")}`)
    setPane("active")
  }

  // Keyboard: 1 to 9 pick the incident type, N jumps to the note, Ctrl+Enter dispatches, Esc clears.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        reset()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault()
        send()
        return
      }
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return
      const n = Number(e.key)
      if (n >= 1 && n <= 9 && ws.types[n - 1]) {
        setTypeId(ws.types[n - 1].id)
        setOverrides({})
        setPane("new")
      }
      if (e.key === "n" || e.key === "N") {
        e.preventDefault()
        setPane("new")
        setTimeout(() => noteRef.current?.focus(), 0)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const open = ws.incidents.filter((i) => i.status === "open")

  return (
    <div className="console2">
      <section className="mapcard" aria-label="Venue">
        <VenueMap
          venue={ws.venue}
          imageUrl={imageUrl}
          departments={ws.departments}
          roster={ws.roster}
          incidents={ws.incidents}
          draft={pane === "new" ? draft : null}
          slots={pane === "new" && plan ? plan.slots : []}
          selected={selected}
          onPick={(p) => {
            setDraft(p)
            setOverrides({})
            setPane("new")
          }}
          onSelectIncident={(id) => {
            setSelected(id)
            setPane("active")
          }}
          label="Venue map. Click to place an incident."
        />
        <Legend departments={ws.departments} />
        <p className="keys">
          Keys: <kbd>1</kbd>–<kbd>9</kbd> incident type · <kbd>N</kbd> note · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> dispatch · <kbd>Esc</kbd> clear · <kbd>F1</kbd>–<kbd>F6</kbd> screens
        </p>
      </section>

      <section className="side">
        <nav className="tabs" role="tablist">
          <button role="tab" aria-selected={pane === "new"} onClick={() => setPane("new")}>New incident</button>
          <button role="tab" aria-selected={pane === "active"} onClick={() => setPane("active")}>
            Incidents{open.length ? ` (${open.length})` : ""}
          </button>
          <button role="tab" aria-selected={pane === "units"} onClick={() => setPane("units")}>Units</button>
        </nav>

        {pane === "new" && (
          <div className="pane">
            {ws.types.length === 0 && <p className="flag">Add an incident type first, on the Incident types screen.</p>}
            <div className="field">
              <span>What's happening</span>
              <div className="types">
                {ws.types.map((t, i) => (
                  <button
                    key={t.id}
                    className={t.id === typeId ? "chip on" : "chip"}
                    onClick={() => {
                      setTypeId(t.id)
                      setOverrides({})
                    }}
                  >
                    {i < 9 && <kbd>{i + 1}</kbd>} {t.priority === 1 && <b className="p1">P1</b>} {t.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="field">
              <span>Where</span>
              <select
                value=""
                onChange={(e) => {
                  const p = ws.venue.places.find((pl) => pl.id === e.target.value)
                  if (p) {
                    setDraft({ ...p.at })
                    setOverrides({})
                  }
                }}
              >
                <option value="">{draft ? nearestPlace(ws.venue.places, draft) : "Click the map, or pick a place"}</option>
                {ws.venue.places.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Note</span>
              <input ref={noteRef} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Section 104, row 12, adult male" maxLength={200} />
            </label>

            {!draft && <p className="hint">Click the map where it's happening to see who Relay would send.</p>}

            {plan && type && draft && (
              <div className="plan">
                <h3>Relay would send</h3>
                <ul>
                  {plan.slots.map((s, i) => {
                    const options = candidatesFor(s.need.anyOf, draft, ws.roster, ws.settings).slice(0, 8)
                    return (
                      <li key={i} className={s.pick ? "" : "gap"}>
                        <div className="need">{s.need.label}</div>
                        {s.pick ? (
                          <div className="who">
                            <strong>{s.pick.responder.name}</strong> <Dept ws={ws} name={s.pick.responder.dept} />
                            <div className="meta">
                              {s.pick.matched} · {s.pick.responder.post || "no post"} · {s.pick.meters} m · about {formatEta(s.pick.seconds)} · by {s.pick.responder.radio ? "radio" : "app"}
                            </div>
                          </div>
                        ) : (
                          <div className="who">Nobody available. This goes to command.</div>
                        )}
                        {options.length > 0 && (
                          <select
                            className="swap"
                            aria-label={`Send someone else for ${s.need.label}`}
                            value={s.pick?.responder.id ?? ""}
                            onChange={(e) => setOverrides({ ...overrides, [i]: e.target.value || null })}
                          >
                            <option value="">Leave this role empty</option>
                            {options.map((c) => (
                              <option key={c.responder.id} value={c.responder.id}>
                                {c.responder.name} ({c.responder.dept}), {formatEta(c.seconds)}
                              </option>
                            ))}
                          </select>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {dupes && <p className="flag">The same person is on two roles. Pick someone else for one of them.</p>}
                <Compare plan={plan} homeDept={type.homeDept} />
                <button className="primary" onClick={send} disabled={dupes || !plan.slots.some((s) => s.pick)}>
                  Dispatch <small>Ctrl+Enter</small>
                </button>
              </div>
            )}
          </div>
        )}

        {pane === "active" && <IncidentList ws={ws} dispatch={dispatch} selected={selected} setSelected={setSelected} />}
        {pane === "units" && <Units ws={ws} dispatch={dispatch} />}
      </section>
    </div>
  )
}

function Compare({ plan, homeDept }: { plan: Plan; homeDept: string }) {
  const relay = plan.firstArrival
  const dept = plan.deptOnly.firstArrival
  if (relay === null) return null
  if (dept === null) return <p className="compare">{homeDept} alone has nobody free for this. Relay still found help about {formatEta(relay)} away.</p>
  const saved = dept - relay
  if (saved < 15) return <p className="compare same">The closest help is already in {homeDept}, so a {homeDept}-only dispatch would send about the same.</p>
  return (
    <p className="compare">
      A {homeDept}-only dispatch would get someone there in about {formatEta(dept)}. Relay gets someone there in about {formatEta(relay)}, <strong>{formatEta(saved)} sooner</strong>.
    </p>
  )
}

export function phoneUrl(ws: Workspace, r: Responder) {
  return `/responder?event=${encodeURIComponent(ws.id)}&id=${encodeURIComponent(r.id)}`
}

function openPhone(ws: Workspace, r: Responder) {
  window.open(phoneUrl(ws, r), `relay-${r.id}`, "width=400,height=760")
}

function IncidentList({ ws, dispatch, selected, setSelected }: { ws: Workspace; dispatch: (a: Action) => void; selected: string | null; setSelected: (id: string | null) => void }) {
  const [showClosed, setShowClosed] = useState(false)
  const now = useNow()
  const open = ws.incidents.filter((i) => i.status === "open").sort((a, b) => a.priority - b.priority || a.createdAt - b.createdAt)
  const closed = ws.incidents.filter((i) => i.status === "closed")
  return (
    <div className="pane">
      {ws.incidents.length === 0 && <p className="hint">No incidents yet. Start one from New incident.</p>}
      {open.map((inc) => (
        <IncidentCard key={inc.id} ws={ws} inc={inc} dispatch={dispatch} now={now} selected={selected === inc.id} onSelect={() => setSelected(inc.id)} />
      ))}
      {closed.length > 0 && (
        <button className="link" onClick={() => setShowClosed(!showClosed)}>
          {showClosed ? "Hide" : "Show"} {closed.length} closed
        </button>
      )}
      {showClosed && closed.map((inc) => <IncidentCard key={inc.id} ws={ws} inc={inc} dispatch={dispatch} now={now} selected={false} onSelect={() => setSelected(inc.id)} />)}
    </div>
  )
}

const STATE_LABEL: Record<string, string> = { notified: "Notified", accepted: "On the way", "on scene": "On scene", declined: "Couldn't take it", cleared: "Cleared" }

function IncidentCard({ ws, inc, dispatch, now, selected, onSelect }: { ws: Workspace; inc: Incident; dispatch: (a: Action) => void; now: number; selected: boolean; onSelect: () => void }) {
  const [disp, setDisp] = useState<Disposition>("Treated on scene")
  const [noteText, setNoteText] = useState("")
  const [helpFor, setHelpFor] = useState<string | null>(null)
  const ref = useRef<HTMLElement>(null)
  const person = (id: string) => ws.roster.find((r) => r.id === id)
  const type = ws.types.find((t) => t.id === inc.typeId)

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [selected])

  const onScene = inc.assigned.flatMap((a) => (a.onSceneAt ? [a.onSceneAt] : []))
  const firstOnScene = onScene.length ? Math.min(...onScene) : null
  const elapsed = (inc.closedAt ?? now) - inc.createdAt

  // Roles that still need someone: the open ones, plus a way to send extra help for any role.
  const roles = type ? type.needs : []
  const needFor = (label: string) => roles.find((n) => n.label === label)?.anyOf ?? ws.quals
  const helpOptions: Candidate[] = helpFor ? candidatesFor(needFor(helpFor), inc.at, ws.roster, ws.settings).slice(0, 6) : []

  return (
    <article ref={ref} className={`incident ${inc.status}${selected ? " sel" : ""}`} onClick={onSelect}>
      <header>
        <div>
          <strong>{inc.id}</strong> <b className={`pri p${inc.priority}`}>P{inc.priority}</b> {inc.typeLabel}
          <div className="meta">
            {inc.place} · {clock(inc.createdAt)}
            {inc.note ? ` · ${inc.note}` : ""}
          </div>
        </div>
        <div className="timers">
          <span className={inc.status === "open" ? "badge live" : "badge"}>{inc.status === "open" ? formatDuration(elapsed) : inc.disposition ?? "Closed"}</span>
          {firstOnScene && <small className="meta">First on scene {formatDuration(firstOnScene - inc.createdAt)}</small>}
        </div>
      </header>

      <ul className="assigned">
        {inc.assigned.map((a, k) => {
          const r = person(a.responderId)
          const live = inc.status === "open" && (a.state === "notified" || a.state === "accepted" || a.state === "on scene")
          return (
            <li key={k} className={`st-${a.state.replace(" ", "")}`}>
              <div>
                <strong>{r?.name ?? a.responderId}</strong> {r && <Dept ws={ws} name={r.dept} />}
                <div className="meta">
                  {a.need} · {a.meters} m · <b>{STATE_LABEL[a.state]}</b>
                  {r && !r.radio ? " · app only" : ""}
                </div>
              </div>
              {live && r && (
                <div className="acts" onClick={(e) => e.stopPropagation()}>
                  {a.state === "notified" && <button className="small" onClick={() => dispatch({ type: "respond", incidentId: inc.id, responderId: r.id, move: "accept", now: Date.now() })}>Accept</button>}
                  {a.state !== "on scene" && <button className="small" onClick={() => dispatch({ type: "respond", incidentId: inc.id, responderId: r.id, move: "onScene", now: Date.now() })}>On scene</button>}
                  {a.state === "notified" && <button className="small quiet" onClick={() => dispatch({ type: "respond", incidentId: inc.id, responderId: r.id, move: "decline", now: Date.now() })}>Can't</button>}
                  {a.state !== "notified" && <button className="small quiet" onClick={() => dispatch({ type: "respond", incidentId: inc.id, responderId: r.id, move: "clear", now: Date.now() })}>Clear</button>}
                  <button className="small quiet" title="Open this person's phone view in a new window" onClick={() => openPhone(ws, r)}>Phone</button>
                </div>
              )}
            </li>
          )
        })}
        {inc.unfilled.map((u, k) => (
          <li key={`u${k}`} className="gap">
            <div>
              {u}
              <div className="meta">Nobody on it yet</div>
            </div>
            {inc.status === "open" && (
              <button
                className="small"
                onClick={(e) => {
                  e.stopPropagation()
                  setHelpFor(helpFor === u ? null : u)
                }}
              >
                Find someone
              </button>
            )}
          </li>
        ))}
      </ul>

      {inc.status === "open" && (
        <div className="more" onClick={(e) => e.stopPropagation()}>
          {helpFor && (
            <div className="helplist">
              <div className="need">Closest free for {helpFor.toLowerCase()}</div>
              {helpOptions.length === 0 && <p className="hint">Nobody free with the right qualification.</p>}
              {helpOptions.map((c) => (
                <button
                  key={c.responder.id}
                  className="pickrow"
                  onClick={() => {
                    dispatch({ type: "addHelp", incidentId: inc.id, need: helpFor, responderId: c.responder.id, meters: c.meters, seconds: c.seconds, now: Date.now() })
                    setHelpFor(null)
                  }}
                >
                  <span>
                    <strong>{c.responder.name}</strong> <Dept ws={ws} name={c.responder.dept} />
                  </span>
                  <span className="meta">{c.matched} · about {formatEta(c.seconds)}</span>
                </button>
              ))}
            </div>
          )}
          <div className="row">
            <select value="" onChange={(e) => e.target.value && setHelpFor(e.target.value)} aria-label="Send more help">
              <option value="">Send more help for...</option>
              {roles.map((n) => (
                <option key={n.label} value={n.label}>{n.label}</option>
              ))}
            </select>
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              dispatch({ type: "note", incidentId: inc.id, text: noteText, now: Date.now() })
              setNoteText("")
            }}
          >
            <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add a note to the log" maxLength={240} />
            <button className="ghost" type="submit">Add</button>
          </form>
          <div className="row">
            <select value={disp} onChange={(e) => setDisp(e.target.value as Disposition)} aria-label="Disposition">
              {DISPOSITIONS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <button className="ghost" onClick={() => dispatch({ type: "close", incidentId: inc.id, disposition: disp, now: Date.now() })}>Close incident</button>
          </div>
        </div>
      )}

      <details onClick={(e) => e.stopPropagation()}>
        <summary>Log ({inc.log.length})</summary>
        <ol className="log">
          {inc.log.map((l, i) => (
            <li key={i}>
              <time>{clock(l.t)}</time> {l.text}
            </li>
          ))}
        </ol>
      </details>
    </article>
  )
}

function Units({ ws, dispatch }: { ws: Workspace; dispatch: (a: Action) => void }) {
  const callFor = (id: string) => ws.incidents.find((i) => i.status === "open" && i.assigned.some((a) => a.responderId === id && ["notified", "accepted", "on scene"].includes(a.state)))
  const counts = { available: 0, assigned: 0, break: 0, off: 0 }
  for (const r of ws.roster) counts[r.status]++
  return (
    <div className="pane">
      <p className="meta">
        {counts.available} available · {counts.assigned} on a call · {counts.break} on break · {counts.off} off duty
      </p>
      {ws.departments.map((d) => {
        const people = ws.roster.filter((r) => r.dept === d.name)
        if (!people.length) return null
        return (
          <div key={d.name} className="unitgroup">
            <h4 style={{ color: d.color }}>{d.name}</h4>
            <ul className="units">
              {people.map((r) => {
                const inc = callFor(r.id)
                return (
                  <li key={r.id} className={`s-${r.status}`}>
                    <span>
                      <strong>{r.name}</strong> {r.callsign && <small className="meta">{r.callsign}</small>}
                      <div className="meta">{inc ? `${inc.id} ${inc.typeLabel}` : r.post || "No post"}</div>
                    </span>
                    {r.status === "assigned" ? (
                      <span className="badge live">On a call</span>
                    ) : (
                      <select value={r.status} onChange={(e) => dispatch({ type: "setStatus", responderId: r.id, status: e.target.value as Responder["status"] })} aria-label={`Status for ${r.name}`}>
                        <option value="available">Available</option>
                        <option value="break">On break</option>
                        <option value="off">Off duty</option>
                      </select>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
      {ws.roster.some((r) => !ws.departments.some((d) => d.name === r.dept)) && <p className="hint">Some people are in a department that isn't on the Event and data screen.</p>}
    </div>
  )
}
