"use client"

import { useRef, useState } from "react"
import { download, loadImage, saveImage, slug } from "@/lib/persist"
import { uid } from "@/lib/seed"
import type { Action } from "@/lib/store"
import type { Workspace } from "@/lib/types"

type Props = { ws: Workspace; dispatch: (a: Action) => void; add: (w: Workspace) => void; remove: (id: string) => void }

type Backup = { app: "relay"; version: 1; workspace: Workspace; image?: string }

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(b)
  })

export function SettingsView({ ws, dispatch, add, remove }: Props) {
  const [newDept, setNewDept] = useState("")
  const [newQual, setNewQual] = useState("")
  const [msg, setMsg] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const s = ws.settings
  const used = (dept: string) => ws.roster.some((r) => r.dept === dept) || ws.types.some((t) => t.homeDept === dept)
  const qualUsed = (q: string) => ws.roster.some((r) => r.quals.includes(q)) || ws.types.some((t) => t.needs.some((n) => n.anyOf.includes(q)))

  const exportBackup = async () => {
    const b: Backup = { app: "relay", version: 1, workspace: ws }
    if (ws.venue.imageId) {
      const blob = await loadImage(ws.venue.imageId)
      if (blob) b.image = await blobToDataUrl(blob)
    }
    download(`${slug(ws.name)}-relay-backup.json`, JSON.stringify(b), "application/json")
  }

  const importBackup = async (f: File) => {
    setMsg(null)
    try {
      const b = JSON.parse(await f.text()) as Backup
      if (b.app !== "relay" || !b.workspace?.roster || !b.workspace?.venue) throw new Error("not a Relay backup")
      // Always a new copy, so an import never overwrites an event you have open.
      const w: Workspace = { ...b.workspace, id: uid("ev"), name: `${b.workspace.name} (imported)` }
      if (b.image) {
        const blob = await (await fetch(b.image)).blob()
        const id = uid("img")
        await saveImage(id, blob)
        w.venue = { ...w.venue, imageId: id }
      } else if (w.venue.background === "image") w.venue = { ...w.venue, background: "blank", imageId: undefined }
      add(w)
      setMsg(`Imported "${w.name}".`)
    } catch (e) {
      setMsg(`That file didn't load (${e instanceof Error ? e.message : "unknown error"}).`)
    }
  }

  return (
    <div className="screen settings">
      <div className="grid2">
        <section className="card pane">
          <h3>Event</h3>
          <label className="field">
            <span>Name</span>
            <input value={ws.name} onChange={(e) => dispatch({ type: "setMeta", name: e.target.value })} />
          </label>
          <label className="field">
            <span>Date</span>
            <input type="date" value={ws.date} onChange={(e) => dispatch({ type: "setMeta", date: e.target.value })} />
          </label>

          <h3>Planning</h3>
          <div className="row">
            <label className="field">
              <span>Walking speed (m/s)</span>
              <input type="number" step={0.1} min={0.5} max={5} value={s.walkMps} onChange={(e) => dispatch({ type: "setSettings", settings: { ...s, walkMps: Math.min(5, Math.max(0.5, Number(e.target.value) || 1.3)) } })} />
            </label>
            <label className="field">
              <span>Detour factor</span>
              <input type="number" step={0.05} min={1} max={3} value={s.detour} onChange={(e) => dispatch({ type: "setSettings", settings: { ...s, detour: Math.min(3, Math.max(1, Number(e.target.value) || 1.3)) } })} />
            </label>
            <label className="field">
              <span>People compared per role</span>
              <input type="number" min={1} max={12} value={s.candidates} onChange={(e) => dispatch({ type: "setSettings", settings: { ...s, candidates: Math.min(12, Math.max(1, Math.round(Number(e.target.value) || 6))) } })} />
            </label>
          </div>
          <p className="meta">
            Walking time is straight-line distance times the detour factor, divided by the walking speed. 1.3 m/s is a normal walk. Use a higher speed if responders have carts.
          </p>
        </section>

        <section className="card pane">
          <h3>Departments</h3>
          <ul className="placelist">
            {ws.departments.map((d, i) => (
              <li key={d.name}>
                <input type="color" value={d.color} aria-label={`${d.name} color`} onChange={(e) => dispatch({ type: "setDepartments", departments: ws.departments.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)) })} />
                <span className="grow">{d.name}</span>
                <button className="link danger" disabled={used(d.name) || ws.departments.length <= 1} title={used(d.name) ? "Someone on the roster or an incident type uses it" : undefined} onClick={() => dispatch({ type: "setDepartments", departments: ws.departments.filter((_, j) => j !== i) })}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              const n = newDept.trim()
              if (n && !ws.departments.some((d) => d.name.toLowerCase() === n.toLowerCase())) dispatch({ type: "setDepartments", departments: [...ws.departments, { name: n, color: "#7c5cff" }] })
              setNewDept("")
            }}
          >
            <input value={newDept} onChange={(e) => setNewDept(e.target.value)} placeholder="Add a department" />
            <button className="ghost" type="submit">Add</button>
          </form>

          <h3>Qualifications</h3>
          <div className="types">
            {ws.quals.map((q) => (
              <span key={q} className="chip">
                {q}{" "}
                <button className="x" aria-label={`Remove ${q}`} disabled={qualUsed(q)} title={qualUsed(q) ? "Someone or an incident type uses it" : "Remove"} onClick={() => dispatch({ type: "setQuals", quals: ws.quals.filter((x) => x !== q) })}>
                  ×
                </button>
              </span>
            ))}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              const n = newQual.trim()
              if (n && !ws.quals.some((q) => q.toLowerCase() === n.toLowerCase())) dispatch({ type: "setQuals", quals: [...ws.quals, n] })
              setNewQual("")
            }}
          >
            <input value={newQual} onChange={(e) => setNewQual(e.target.value)} placeholder="Add a qualification, like Narcan" />
            <button className="ghost" type="submit">Add</button>
          </form>
        </section>
      </div>

      <section className="card pane">
        <h3>Data</h3>
        <p className="meta">Everything is saved in this browser only. Back up an event to move it to another computer or keep a copy.</p>
        <div className="row wrap">
          <button className="ghost" onClick={exportBackup}>Back up this event</button>
          <button className="ghost" onClick={() => file.current?.click()}>Restore from a backup</button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ""
              if (f) importBackup(f)
            }}
          />
          <button
            className="ghost"
            onClick={() => {
              const copy: Workspace = { ...structuredClone(ws), id: uid("ev"), name: `${ws.name} (copy)`, incidents: [], seq: 1, sample: false }
              copy.roster = copy.roster.map((r) => ({ ...r, status: r.status === "assigned" ? "available" : r.status }))
              add(copy)
            }}
          >
            Copy setup to a new event
          </button>
          <button className="ghost danger" disabled={!ws.incidents.length} onClick={() => window.confirm("Clear every incident in this event? The roster and venue stay.") && dispatch({ type: "clearIncidents" })}>
            Clear incidents
          </button>
          <button className="ghost danger" onClick={() => window.confirm(`Delete "${ws.name}" from this browser? Back it up first if you want to keep it.`) && remove(ws.id)}>
            Delete event
          </button>
        </div>
        {msg && <p className="notice">{msg}</p>}
      </section>
    </div>
  )
}
