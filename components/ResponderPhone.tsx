"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { channel, loadImage, readIndex, readWorkspace, workspaceStorageKey, type SyncMessage } from "@/lib/persist"
import { formatEta } from "@/lib/routing"
import { activeAssignmentsFor, type Move } from "@/lib/store"
import type { Workspace } from "@/lib/types"
import { VenueMap } from "./Map"

// What a responder without a radio would see on their own phone. In this version it runs in another
// window on the same computer and talks to the console window over a BroadcastChannel.
export function ResponderPhone() {
  const params = useSearchParams()
  const eventId = params.get("event") ?? readIndexSafe()
  const id = params.get("id")
  const [ws, setWs] = useState<Workspace | null>(null)
  const [online, setOnline] = useState<boolean | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const bc = useRef<BroadcastChannel | null>(null)
  const seen = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!eventId) return
    setWs(readWorkspace(eventId))
    const onStorage = (e: StorageEvent) => {
      if (e.key === workspaceStorageKey(eventId)) setWs(readWorkspace(eventId))
    }
    window.addEventListener("storage", onStorage)
    const c = channel()
    bc.current = c
    let lastPong = 0
    if (c) {
      c.onmessage = (e: MessageEvent<SyncMessage>) => {
        const m = e.data
        if (m.kind === "state" && m.workspace.id === eventId) setWs(m.workspace)
        if (m.kind === "pong" && m.workspaceId === eventId) {
          lastPong = Date.now()
          setOnline(true)
        }
      }
    }
    const ping = () => {
      c?.postMessage({ kind: "ping", workspaceId: eventId } satisfies SyncMessage)
      setTimeout(() => setOnline(Date.now() - lastPong < 6000), 1500)
    }
    ping()
    const t = setInterval(ping, 5000)
    return () => {
      clearInterval(t)
      window.removeEventListener("storage", onStorage)
      c?.close()
    }
  }, [eventId])

  const imageId = ws?.venue.background === "image" ? ws.venue.imageId : undefined
  useEffect(() => {
    let url: string | null = null
    if (!imageId) return
    loadImage(imageId).then((b) => {
      if (b) {
        url = URL.createObjectURL(b)
        setImageUrl(url)
      }
    })
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [imageId])

  const me = ws?.roster.find((r) => r.id === id) ?? null
  const calls = ws && me ? activeAssignmentsFor(ws, me.id) : []
  const callKey = calls.map((c) => `${c.incident.id}:${c.assignment.notifiedAt}:${c.assignment.state}`).join("|")

  // Buzz and flash the tab title when a new call comes in.
  useEffect(() => {
    const fresh = calls.filter((c) => c.assignment.state === "notified" && !seen.current.has(`${c.incident.id}:${c.assignment.notifiedAt}`))
    for (const c of calls) seen.current.add(`${c.incident.id}:${c.assignment.notifiedAt}`)
    if (!fresh.length) return
    try {
      navigator.vibrate?.([300, 150, 300])
    } catch {}
    const old = document.title
    let on = false
    const t = setInterval(() => {
      document.title = on ? old : "New call"
      on = !on
    }, 700)
    const stop = setTimeout(() => {
      clearInterval(t)
      document.title = old
    }, 8000)
    return () => {
      clearInterval(t)
      clearTimeout(stop)
      document.title = old
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callKey])

  const send = (incidentId: string, move: Move) => {
    if (!ws || !me) return
    bc.current?.postMessage({ kind: "action", workspaceId: ws.id, action: { type: "respond", incidentId, responderId: me.id, move, now: Date.now(), via: "app" } } satisfies SyncMessage)
  }

  if (!eventId || !ws)
    return (
      <div className="phone">
        <p className="flag">This event isn't saved in this browser. Open Relay first, then use the Phone link next to someone on the roster.</p>
        <a className="ghost" href="/">Open Relay</a>
      </div>
    )

  if (!me)
    return (
      <div className="phone">
        <h1>Who are you?</h1>
        <p className="meta">Pick a person to see their calls the way they would on their own phone.</p>
        <ul className="pickpeople">
          {[...ws.roster]
            .sort((a, b) => Number(a.radio) - Number(b.radio) || a.name.localeCompare(b.name))
            .map((r) => (
              <li key={r.id}>
                <a href={`/responder?event=${encodeURIComponent(ws.id)}&id=${encodeURIComponent(r.id)}`}>
                  <strong>{r.name}</strong> <span className="meta">{r.dept}{r.radio ? "" : " · app only"}</span>
                </a>
              </li>
            ))}
        </ul>
      </div>
    )

  return (
    <div className="phone">
      <header className="phonehead">
        <div>
          <strong>{me.name}</strong>
          <div className="meta">
            {me.dept}
            {me.callsign ? ` · ${me.callsign}` : ""} · {me.post || "no post"}
          </div>
        </div>
        <span className={`badge ${me.status === "available" ? "" : "live"}`}>{me.status === "assigned" ? "On a call" : me.status === "available" ? "Available" : me.status === "break" ? "On break" : "Off duty"}</span>
      </header>
      {online === false && <p className="flag">The Relay console isn't open in this browser, so your taps won't reach dispatch. Open Relay in another window.</p>}

      {calls.length === 0 && (
        <div className="idle">
          <p>No calls right now.</p>
          <p className="meta">When dispatch sends you, the call shows up here and the window title flashes.</p>
        </div>
      )}

      {calls.map(({ incident: inc, assignment: a }) => (
        <article key={`${inc.id}-${a.notifiedAt}`} className={`callcard p${inc.priority} ${a.state === "notified" ? "ringing" : ""}`}>
          <div className="need">
            P{inc.priority} · {inc.id}
          </div>
          <h2>{inc.typeLabel}</h2>
          <p>
            <strong>{inc.place}</strong>
            {inc.note ? ` · ${inc.note}` : ""}
          </p>
          <p className="meta">
            You're needed as: {a.need}. About {a.meters} m, {formatEta(a.seconds)} on foot.
          </p>
          <div className="phonemap">
            <VenueMap venue={ws.venue} imageUrl={imageUrl} departments={ws.departments} roster={[me]} incidents={[inc]} selected={inc.id} label="Where you are and where the call is" />
          </div>
          <div className="phoneacts">
            {a.state === "notified" && (
              <>
                <button className="primary" onClick={() => send(inc.id, "accept")}>Accept</button>
                <button className="ghost" onClick={() => send(inc.id, "decline")}>Can't take it</button>
              </>
            )}
            {a.state === "accepted" && <button className="primary" onClick={() => send(inc.id, "onScene")}>I'm on scene</button>}
            {a.state === "on scene" && <button className="ghost" onClick={() => send(inc.id, "clear")}>I'm clear</button>}
          </div>
        </article>
      ))}
      <p className="meta foot">Relay responder view · this window stands in for the person's phone</p>
    </div>
  )
}

function readIndexSafe() {
  if (typeof window === "undefined") return null
  return readIndex().current
}
