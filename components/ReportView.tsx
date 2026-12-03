"use client"

import { useMemo } from "react"
import { incidentsToCsv } from "@/lib/csv"
import { download, slug } from "@/lib/persist"
import { buildReport, toScene } from "@/lib/report"
import { formatDuration, formatEta } from "@/lib/routing"
import type { Workspace } from "@/lib/types"
import { clock } from "./DispatchView"

export function ReportView({ ws }: { ws: Workspace }) {
  const r = useMemo(() => buildReport(ws), [ws])
  const name = (id: string) => ws.roster.find((x) => x.id === id)?.name ?? id
  const file = slug(ws.name)

  return (
    <div className="screen report">
      <div className="toolbar no-print">
        <h2>After-action report</h2>
        <span className="grow" />
        <button className="ghost" onClick={() => download(`${file}-incidents.csv`, incidentsToCsv(ws.incidents, name), "text/csv")} disabled={!ws.incidents.length}>Incidents CSV</button>
        <button className="ghost" onClick={() => download(`${file}-log.json`, JSON.stringify({ event: ws.name, date: ws.date, incidents: ws.incidents }, null, 2), "application/json")} disabled={!ws.incidents.length}>
          Full log JSON
        </button>
        <button className="ghost" onClick={() => window.print()}>Print</button>
      </div>

      <header className="printhead">
        <h1>{ws.name}</h1>
        <p className="meta">
          {ws.date} · {ws.venue.name} · {ws.roster.length} on the roster · printed {new Date().toLocaleString()}
        </p>
      </header>

      {r.total === 0 ? (
        <p className="hint">No incidents yet. Dispatch something and the numbers fill in here.</p>
      ) : (
        <>
          <section className="stats">
            <div className="stat"><b>{r.total}</b><span>incidents ({r.open} open)</span></div>
            <div className="stat"><b>{r.medianToScene === null ? "–" : formatDuration(r.medianToScene)}</b><span>median, report to first on scene</span></div>
            <div className="stat"><b>{r.medianToAccept === null ? "–" : formatDuration(r.medianToAccept)}</b><span>median time to accept</span></div>
            <div className="stat"><b>{r.crossDept}</b><span>calls with help from another department</span></div>
            <div className="stat"><b>{r.estimatedSecondsSaved ? formatEta(r.estimatedSecondsSaved) : "–"}</b><span>estimated sooner than department-only, all calls</span></div>
            <div className="stat"><b>{r.declines}</b><span>calls declined by a responder</span></div>
          </section>
          <p className="meta">
            Times to scene and to accept are measured from the button presses in this event. The department-only comparison is the planner's estimate from straight-line distance, not a
            measured result.
          </p>

          <div className="grid2">
            <section className="card">
              <h3>By type</h3>
              <table className="grid-table">
                <tbody>
                  {r.byType.map((x) => (
                    <tr key={x.label}><td>{x.label}</td><td className="num">{x.count}</td></tr>
                  ))}
                </tbody>
              </table>
              {r.byDisposition.length > 0 && (
                <>
                  <h3>By outcome</h3>
                  <table className="grid-table">
                    <tbody>
                      {r.byDisposition.map((x) => (
                        <tr key={x.label}><td>{x.label}</td><td className="num">{x.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </section>
            <section className="card">
              <h3>Who took the calls</h3>
              <table className="grid-table">
                <thead><tr><th>Name</th><th>Department</th><th className="num">Calls</th><th className="num">Time on scene</th></tr></thead>
                <tbody>
                  {r.load.map((x) => (
                    <tr key={x.id}><td>{x.name}</td><td>{x.dept}</td><td className="num">{x.calls}</td><td className="num">{formatDuration(x.onSceneMs)}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <section className="card">
            <h3>Incident log</h3>
            <table className="grid-table">
              <thead>
                <tr><th>ID</th><th>Type</th><th>Where</th><th>Reported</th><th>To scene</th><th>Outcome</th><th>Responders</th></tr>
              </thead>
              <tbody>
                {[...ws.incidents].reverse().map((i) => {
                  const t = toScene(i)
                  return (
                    <tr key={i.id}>
                      <td>{i.id}</td>
                      <td>P{i.priority} {i.typeLabel}</td>
                      <td>{i.place}{i.note ? <div className="meta">{i.note}</div> : null}</td>
                      <td>{clock(i.createdAt)}</td>
                      <td>{t === null ? "–" : formatDuration(t)}</td>
                      <td>{i.status === "open" ? "Open" : i.disposition}</td>
                      <td>{i.assigned.filter((a) => a.state !== "declined").map((a) => name(a.responderId)).join(", ") || "–"}{i.unfilled.length > 0 && i.status === "open" ? <div className="meta">Unfilled: {i.unfilled.join(", ")}</div> : null}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  )
}
