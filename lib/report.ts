import type { Incident, Workspace } from "./types.ts"

export type Report = {
  total: number
  open: number
  closed: number
  byType: { label: string; count: number }[]
  byDisposition: { label: string; count: number }[]
  // Time from the report to the first person on scene, for incidents where someone got there.
  medianToScene: number | null
  slowestToScene: { id: string; ms: number } | null
  medianToAccept: number | null
  declines: number
  unfilledRoles: number
  // Sum of the planner's estimates: how much sooner Relay's pick was due than a department-only pick.
  estimatedSecondsSaved: number
  crossDept: number // incidents where at least one responder came from outside the home department
  load: { id: string; name: string; dept: string; calls: number; onSceneMs: number }[]
}

export function median(xs: number[]) {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}

const count = (xs: string[]) => {
  const m = new Map<string, number>()
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1)
  return [...m].map(([label, n]) => ({ label, count: n })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

export function toScene(i: Incident) {
  const t = i.assigned.flatMap((x) => (x.onSceneAt ? [x.onSceneAt - i.createdAt] : []))
  return t.length ? Math.min(...t) : null
}

export function buildReport(w: Workspace, now = Date.now()): Report {
  const incs = w.incidents
  const scene = incs.flatMap((i) => {
    const t = toScene(i)
    return t === null ? [] : [{ id: i.id, ms: t }]
  })
  const accept = incs.flatMap((i) => i.assigned.flatMap((x) => (x.acceptedAt ? [x.acceptedAt - x.notifiedAt] : [])))
  const homeDept = new Map(w.types.map((t) => [t.id, t.homeDept]))
  const deptOf = new Map(w.roster.map((r) => [r.id, r.dept]))

  const load = new Map<string, { calls: number; onSceneMs: number }>()
  for (const i of incs)
    for (const x of i.assigned) {
      if (x.state === "declined") continue
      const e = load.get(x.responderId) ?? { calls: 0, onSceneMs: 0 }
      e.calls++
      if (x.onSceneAt) e.onSceneMs += (x.endedAt ?? (i.status === "open" ? now : i.closedAt ?? now)) - x.onSceneAt
      load.set(x.responderId, e)
    }

  let saved = 0
  for (const i of incs) {
    const { relay, deptOnly } = i.estimate
    if (relay !== null && deptOnly !== null && deptOnly > relay) saved += deptOnly - relay
  }

  return {
    total: incs.length,
    open: incs.filter((i) => i.status === "open").length,
    closed: incs.filter((i) => i.status === "closed").length,
    byType: count(incs.map((i) => i.typeLabel)),
    byDisposition: count(incs.flatMap((i) => (i.disposition ? [i.disposition] : []))),
    medianToScene: median(scene.map((s) => s.ms)),
    slowestToScene: scene.length ? scene.reduce((a, b) => (b.ms > a.ms ? b : a)) : null,
    medianToAccept: median(accept),
    declines: incs.reduce((n, i) => n + i.assigned.filter((x) => x.state === "declined").length, 0),
    unfilledRoles: incs.reduce((n, i) => n + (i.status === "open" ? i.unfilled.length : 0), 0),
    estimatedSecondsSaved: saved,
    crossDept: incs.filter((i) => i.assigned.some((x) => x.state !== "declined" && deptOf.get(x.responderId) !== homeDept.get(i.typeId))).length,
    load: [...load]
      .map(([id, v]) => {
        const r = w.roster.find((x) => x.id === id)
        return { id, name: r?.name ?? id, dept: r?.dept ?? "", ...v }
      })
      .sort((a, b) => b.calls - a.calls || b.onSceneMs - a.onSceneMs),
  }
}
