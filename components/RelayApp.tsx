"use client"

import { useEffect, useState } from "react"
import { loadImage } from "@/lib/persist"
import { blankWorkspace, sampleWorkspace } from "@/lib/seed"
import { DispatchView } from "./DispatchView"
import { ReportView } from "./ReportView"
import { RosterView } from "./RosterView"
import { SettingsView } from "./SettingsView"
import { TypesView } from "./TypesView"
import { VenueView } from "./VenueView"
import { useWorkspaces } from "./useWorkspaces"

type Tab = "dispatch" | "roster" | "types" | "venue" | "report" | "settings"

const TABS: { id: Tab; label: string; key: string }[] = [
  { id: "dispatch", label: "Dispatch", key: "F1" },
  { id: "roster", label: "Roster", key: "F2" },
  { id: "types", label: "Incident types", key: "F3" },
  { id: "venue", label: "Venue", key: "F4" },
  { id: "report", label: "Report", key: "F5" },
  { id: "settings", label: "Event and data", key: "F6" },
]

export function RelayApp() {
  const { ready, ws, list, dispatch, open, add, remove, saveError } = useWorkspaces()
  const [tab, setTab] = useState<Tab>("dispatch")
  const [imageUrl, setImageUrl] = useState<string | null>(null)

  const imageId = ws?.venue.background === "image" ? ws.venue.imageId : undefined
  useEffect(() => {
    let url: string | null = null
    setImageUrl(null)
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

  // F1 to F6 switch screens, like most dispatch software.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const i = TABS.findIndex((t) => t.key === e.key)
      if (i >= 0) {
        e.preventDefault()
        setTab(TABS[i].id)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  if (!ready || !ws) return <div className="boot">Loading your events...</div>

  const openCount = ws.incidents.filter((i) => i.status === "open").length

  return (
    <div className="app">
      <header className="appbar">
        <div className="brand">
          <strong>Relay</strong>
          <select
            className="eventpick"
            value={ws.id}
            aria-label="Event"
            onChange={(e) => {
              const v = e.target.value
              if (v === "__new") {
                const name = window.prompt("Name the event", "")
                if (name !== null) {
                  add(blankWorkspace(name))
                  setTab("venue")
                }
              } else if (v === "__sample") add(sampleWorkspace())
              else open(v)
            }}
          >
            {list.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.date}
              </option>
            ))}
            <option value="__new">+ New event...</option>
            <option value="__sample">+ Another sample event</option>
          </select>
        </div>
        <nav className="apptabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} title={`${t.label} (${t.key})`}>
              {t.label}
              {t.id === "dispatch" && openCount > 0 && <b className="count">{openCount}</b>}
            </button>
          ))}
        </nav>
        <nav className="applinks">
          <a href="/idea">The idea</a>
          <a href="/mobile">Mobile plan</a>
        </nav>
      </header>

      {saveError && <p className="flag">This browser is out of room, so the last change wasn't saved. Export a backup from Event and data, then delete an old event.</p>}
      {ws.sample && tab === "dispatch" && (
        <p className="notice">
          Sample event with a made-up stadium and roster. Nothing here reaches a real person. Set up your own from the event menu at the top left.
        </p>
      )}

      {tab === "dispatch" && <DispatchView ws={ws} dispatch={dispatch} imageUrl={imageUrl} />}
      {tab === "roster" && <RosterView ws={ws} dispatch={dispatch} imageUrl={imageUrl} />}
      {tab === "types" && <TypesView ws={ws} dispatch={dispatch} />}
      {tab === "venue" && <VenueView ws={ws} dispatch={dispatch} imageUrl={imageUrl} />}
      {tab === "report" && <ReportView ws={ws} />}
      {tab === "settings" && <SettingsView ws={ws} dispatch={dispatch} add={add} remove={remove} />}
    </div>
  )
}
