"use client"

import { useMemo, useRef, useState } from "react"
import { ROSTER_HEADER, rosterFromCsv, rosterToCsv, toCsv } from "@/lib/csv"
import { download, slug } from "@/lib/persist"
import { uid } from "@/lib/seed"
import type { Action } from "@/lib/store"
import type { Responder, Workspace } from "@/lib/types"
import { Dept, phoneUrl } from "./DispatchView"
import { VenueMap } from "./Map"

type Props = { ws: Workspace; dispatch: (a: Action) => void; imageUrl: string | null }

const PALETTE = ["#7c5cff", "#0e9aa7", "#e5484d", "#c27c0e", "#3e63dd", "#2b9a66", "#d6409f", "#8d6e63"]

export function RosterView({ ws, dispatch, imageUrl }: Props) {
  const [q, setQ] = useState("")
  const [dept, setDept] = useState("")
  const [qual, setQual] = useState("")
  const [editing, setEditing] = useState<Responder | null>(null)
  const [msg, setMsg] = useState<string[] | null>(null)
  const [mode, setMode] = useState<"merge" | "replace">("merge")
  const file = useRef<HTMLInputElement>(null)

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return ws.roster.filter(
      (r) =>
        (!dept || r.dept === dept) &&
        (!qual || r.quals.includes(qual)) &&
        (!s || [r.name, r.post, r.callsign ?? "", r.quals.join(" ")].join(" ").toLowerCase().includes(s)),
    )
  }, [ws.roster, q, dept, qual])

  const importFile = async (f: File) => {
    const text = await f.text()
    const res = rosterFromCsv(text, ws, () => uid("r"))
    if (!res.roster.length) {
      setMsg(res.problems.length ? res.problems : ["No people found in that file."])
      return
    }
    if (res.newDepartments.length)
      dispatch({ type: "setDepartments", departments: [...ws.departments, ...res.newDepartments.map((name, i) => ({ name, color: PALETTE[(ws.departments.length + i) % PALETTE.length] }))] })
    if (res.newQuals.length) dispatch({ type: "setQuals", quals: [...ws.quals, ...res.newQuals] })
    dispatch({ type: "importRoster", roster: res.roster, mode })
    setMsg([
      `${mode === "replace" ? "Replaced the roster with" : "Added or updated"} ${res.roster.length} ${res.roster.length === 1 ? "person" : "people"}.`,
      ...(res.newDepartments.length ? [`New departments: ${res.newDepartments.join(", ")}.`] : []),
      ...(res.newQuals.length ? [`New qualifications: ${res.newQuals.join(", ")}.`] : []),
      ...res.problems,
    ])
  }

  return (
    <div className="screen">
      <div className="toolbar">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, post, callsign or qualification" aria-label="Search the roster" />
        <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department">
          <option value="">All departments</option>
          {ws.departments.map((d) => (
            <option key={d.name}>{d.name}</option>
          ))}
        </select>
        <select value={qual} onChange={(e) => setQual(e.target.value)} aria-label="Qualification">
          <option value="">Any qualification</option>
          {ws.quals.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <span className="grow" />
        <button
          className="primary inline"
          onClick={() =>
            setEditing({ id: uid("r"), name: "", dept: ws.departments[0]?.name ?? "Staff", quals: [], status: "available", pos: { x: ws.venue.width / 2, y: ws.venue.height / 2 }, post: "", radio: true })
          }
        >
          Add person
        </button>
      </div>

      <div className="toolbar">
        <span className="meta">
          {rows.length} of {ws.roster.length} shown
        </span>
        <span className="grow" />
        <label className="meta">
          Import mode{" "}
          <select value={mode} onChange={(e) => setMode(e.target.value as "merge" | "replace")}>
            <option value="merge">Add and update by name</option>
            <option value="replace">Replace everyone not on a call</option>
          </select>
        </label>
        <button className="ghost" onClick={() => file.current?.click()}>Import CSV</button>
        <button className="ghost" onClick={() => download(`${slug(ws.name)}-roster.csv`, rosterToCsv(ws.roster), "text/csv")}>Export CSV</button>
        <button className="ghost" onClick={() => download("relay-roster-template.csv", toCsv([ROSTER_HEADER, ["Jordan R.", "EMS", "EMT; CPR/AED", "First aid station", "", "", "yes", "Medic 5", "", "available"]]), "text/csv")}>
          Template
        </button>
        <input
          ref={file}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ""
            if (f) importFile(f)
          }}
        />
      </div>

      {msg && (
        <div className="notice">
          {msg.slice(0, 8).map((m, i) => (
            <div key={i}>{m}</div>
          ))}
          {msg.length > 8 && <div>And {msg.length - 8} more.</div>}
          <button className="link" onClick={() => setMsg(null)}>Dismiss</button>
        </div>
      )}

      {editing && <ResponderForm ws={ws} imageUrl={imageUrl} value={editing} onCancel={() => setEditing(null)} onSave={(r) => { dispatch({ type: "saveResponder", responder: r }); setEditing(null) }} />}

      <div className="tablewrap">
        <table className="grid-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Department</th>
              <th>Qualifications</th>
              <th>Post</th>
              <th>Contact</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <strong>{r.name}</strong>
                  {r.callsign && <div className="meta">{r.callsign}</div>}
                </td>
                <td><Dept ws={ws} name={r.dept} /></td>
                <td>{r.quals.length ? r.quals.join(", ") : <span className="meta">None</span>}</td>
                <td>{r.post || <span className="meta">Not set</span>}</td>
                <td>
                  {r.radio ? "Radio" : <span>App only</span>}
                  {r.phone && <div className="meta">{r.phone}</div>}
                </td>
                <td>
                  {r.status === "assigned" ? (
                    <span className="badge live">On a call</span>
                  ) : (
                    <select value={r.status} onChange={(e) => dispatch({ type: "setStatus", responderId: r.id, status: e.target.value as Responder["status"] })} aria-label={`Status for ${r.name}`}>
                      <option value="available">Available</option>
                      <option value="break">On break</option>
                      <option value="off">Off duty</option>
                    </select>
                  )}
                </td>
                <td className="rowacts">
                  <button className="link" onClick={() => setEditing(r)}>Edit</button>
                  <a className="link" href={phoneUrl(ws, r)} target={`relay-${r.id}`} rel="noopener">Phone</a>
                  <button
                    className="link danger"
                    disabled={r.status === "assigned"}
                    title={r.status === "assigned" ? "Close their incident first" : undefined}
                    onClick={() => {
                      if (window.confirm(`Remove ${r.name} from the roster?`)) dispatch({ type: "deleteResponder", responderId: r.id })
                    }}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {ws.roster.length === 0 && <p className="hint pad">No one on the roster yet. Add people one at a time, or import a CSV. The Template button gives you the columns.</p>}
      </div>
    </div>
  )
}

function ResponderForm({ ws, imageUrl, value, onSave, onCancel }: { ws: Workspace; imageUrl: string | null; value: Responder; onSave: (r: Responder) => void; onCancel: () => void }) {
  const [r, setR] = useState<Responder>(value)
  const set = (patch: Partial<Responder>) => setR({ ...r, ...patch })
  const toggle = (q: string) => set({ quals: r.quals.includes(q) ? r.quals.filter((x) => x !== q) : [...r.quals, q] })
  const isNew = !ws.roster.some((x) => x.id === value.id)

  return (
    <form
      className="card form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!r.name.trim()) return
        onSave({ ...r, name: r.name.trim(), post: r.post.trim(), callsign: r.callsign?.trim() || undefined, phone: r.phone?.trim() || undefined })
      }}
    >
      <h3>{isNew ? "Add a person" : `Edit ${value.name}`}</h3>
      <div className="formgrid">
        <div className="col">
          <label className="field">
            <span>Name</span>
            <input value={r.name} onChange={(e) => set({ name: e.target.value })} required autoFocus />
          </label>
          <label className="field">
            <span>Department</span>
            <select value={r.dept} onChange={(e) => set({ dept: e.target.value })}>
              {ws.departments.map((d) => (
                <option key={d.name}>{d.name}</option>
              ))}
              {!ws.departments.some((d) => d.name === r.dept) && <option>{r.dept}</option>}
            </select>
          </label>
          <div className="field">
            <span>Qualifications</span>
            <div className="types">
              {ws.quals.map((q) => (
                <button type="button" key={q} className={r.quals.includes(q) ? "chip on" : "chip"} aria-pressed={r.quals.includes(q)} onClick={() => toggle(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <label className="field">
              <span>Callsign</span>
              <input value={r.callsign ?? ""} onChange={(e) => set({ callsign: e.target.value })} placeholder="Medic 5" />
            </label>
            <label className="field">
              <span>Phone</span>
              <input value={r.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} placeholder="Optional" />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={r.radio} onChange={(e) => set({ radio: e.target.checked })} /> Carries a radio (if not, calls go to the app)
          </label>
        </div>
        <div className="col">
          <label className="field">
            <span>Post</span>
            <select
              value=""
              onChange={(e) => {
                const p = ws.venue.places.find((x) => x.id === e.target.value)
                if (p) set({ post: p.name, pos: { ...p.at } })
              }}
            >
              <option value="">{r.post || "Pick a place, or click the map"}</option>
              {ws.venue.places.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <input value={r.post} onChange={(e) => set({ post: e.target.value })} placeholder="Or type a post, like Usher, section 104" aria-label="Post name" />
          <div className="minimap">
            <VenueMap venue={ws.venue} imageUrl={imageUrl} departments={ws.departments} roster={[r]} onPick={(pos) => set({ pos })} label="Click to set where this person is posted" />
          </div>
        </div>
      </div>
      <div className="row">
        <button className="primary inline" type="submit">Save</button>
        <button className="ghost" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
