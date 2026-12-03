"use client"

import { useState } from "react"
import { uid } from "@/lib/seed"
import type { Action } from "@/lib/store"
import type { IncidentType, Workspace } from "@/lib/types"

type Props = { ws: Workspace; dispatch: (a: Action) => void }

export function TypesView({ ws, dispatch }: Props) {
  const [editing, setEditing] = useState<IncidentType | null>(null)

  return (
    <div className="screen">
      <div className="toolbar">
        <p className="hint">
          Each incident type lists the roles a call needs. Relay fills each role with a different person who has one of its qualifications, closest first. The first nine get number keys on the
          Dispatch screen.
        </p>
        <span className="grow" />
        <button
          className="primary inline"
          onClick={() => setEditing({ id: uid("t"), label: "", priority: 2, homeDept: ws.departments[0]?.name ?? "", needs: [{ label: "Responder", anyOf: ws.quals.slice(0, 1) }] })}
        >
          Add incident type
        </button>
      </div>

      {editing && (
        <TypeForm
          ws={ws}
          value={editing}
          onCancel={() => setEditing(null)}
          onSave={(t) => {
            dispatch({ type: "saveType", incidentType: t })
            setEditing(null)
          }}
        />
      )}

      <ul className="typelist">
        {ws.types.map((t, i) => (
          <li key={t.id} className="card">
            <div className="row spread">
              <div>
                {i < 9 && <kbd>{i + 1}</kbd>} <b className={`pri p${t.priority}`}>P{t.priority}</b> <strong>{t.label}</strong>
                <div className="meta">Goes to {t.homeDept} under a department-only setup</div>
              </div>
              <div className="rowacts">
                <button className="link" onClick={() => setEditing(t)}>Edit</button>
                <button
                  className="link danger"
                  disabled={ws.types.length <= 1}
                  onClick={() => {
                    if (window.confirm(`Delete "${t.label}"? Past incidents keep their record.`)) dispatch({ type: "deleteType", typeId: t.id })
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
            <ol className="needs">
              {t.needs.map((n, k) => (
                <li key={k}>
                  <strong>{n.label}</strong>: {n.anyOf.join(" or ") || <span className="meta">no qualification set, nobody can fill it</span>}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TypeForm({ ws, value, onSave, onCancel }: { ws: Workspace; value: IncidentType; onSave: (t: IncidentType) => void; onCancel: () => void }) {
  const [t, setT] = useState<IncidentType>(structuredClone(value))
  const set = (patch: Partial<IncidentType>) => setT({ ...t, ...patch })
  const setNeed = (k: number, patch: Partial<IncidentType["needs"][number]>) => set({ needs: t.needs.map((n, i) => (i === k ? { ...n, ...patch } : n)) })
  const valid = t.label.trim() && t.needs.length > 0 && t.needs.every((n) => n.label.trim() && n.anyOf.length)

  return (
    <form
      className="card form"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSave({ ...t, label: t.label.trim(), needs: t.needs.map((n) => ({ ...n, label: n.label.trim() })) })
      }}
    >
      <h3>{ws.types.some((x) => x.id === value.id) ? `Edit ${value.label}` : "New incident type"}</h3>
      <div className="row">
        <label className="field grow">
          <span>Name</span>
          <input value={t.label} onChange={(e) => set({ label: e.target.value })} placeholder="Allergic reaction" required autoFocus />
        </label>
        <label className="field">
          <span>Priority</span>
          <select value={t.priority} onChange={(e) => set({ priority: Number(e.target.value) as 1 | 2 | 3 })}>
            <option value={1}>P1, life threat</option>
            <option value={2}>P2, urgent</option>
            <option value={3}>P3, routine</option>
          </select>
        </label>
        <label className="field">
          <span>Department that owns it</span>
          <select value={t.homeDept} onChange={(e) => set({ homeDept: e.target.value })}>
            {ws.departments.map((d) => (
              <option key={d.name}>{d.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="field">
        <span>Roles this call needs, in order of importance</span>
        <ol className="neededit">
          {t.needs.map((n, k) => (
            <li key={k}>
              <div className="row">
                <input value={n.label} onChange={(e) => setNeed(k, { label: e.target.value })} placeholder="Role, like EMT or first aid" aria-label={`Role ${k + 1} name`} />
                <button type="button" className="link danger" disabled={t.needs.length <= 1} onClick={() => set({ needs: t.needs.filter((_, i) => i !== k) })}>
                  Remove
                </button>
              </div>
              <div className="types">
                {ws.quals.map((q) => {
                  const on = n.anyOf.includes(q)
                  return (
                    <button
                      type="button"
                      key={q}
                      className={on ? "chip on" : "chip"}
                      aria-pressed={on}
                      onClick={() => setNeed(k, { anyOf: on ? n.anyOf.filter((x) => x !== q) : [...n.anyOf, q] })}
                    >
                      {on && <b>{n.anyOf.indexOf(q) + 1}</b>} {q}
                    </button>
                  )
                })}
              </div>
              <p className="meta">Any of the picked qualifications can fill this role. On a tie in distance, the one picked first wins.</p>
            </li>
          ))}
        </ol>
        {t.needs.length < 8 && (
          <button type="button" className="ghost" onClick={() => set({ needs: [...t.needs, { label: "", anyOf: [] }] })}>
            Add a role
          </button>
        )}
      </div>

      <div className="row">
        <button className="primary inline" type="submit" disabled={!valid}>Save</button>
        <button className="ghost" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
