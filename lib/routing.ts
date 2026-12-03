import type { Candidate, IncidentType, Plan, Point, Responder, Settings, Slot } from "./types.ts"

export const DEFAULT_SETTINGS: Settings = { walkMps: 1.3, detour: 1.3, candidates: 6 }

// Distances are straight-line distance times a detour factor, and times assume a walking pace.
// They are estimates, not measured walking routes.
export function walkMeters(a: Point, b: Point, s: Settings = DEFAULT_SETTINGS) {
  return Math.round(Math.hypot(a.x - b.x, a.y - b.y) * s.detour)
}

export function walkSeconds(meters: number, s: Settings = DEFAULT_SETTINGS) {
  return Math.round(meters / s.walkMps)
}

// Every available responder who can fill one need, nearest first.
export function candidatesFor(
  anyOf: readonly string[],
  at: Point,
  roster: Responder[],
  s: Settings = DEFAULT_SETTINGS,
  exclude: ReadonlySet<string> = new Set(),
): Candidate[] {
  const out: Candidate[] = []
  for (const r of roster) {
    if (r.status !== "available" || exclude.has(r.id)) continue
    const matched = anyOf.find((q) => r.quals.includes(q))
    if (!matched) continue
    const meters = walkMeters(r.pos, at, s)
    out.push({ responder: r, meters, seconds: walkSeconds(meters, s), matched })
  }
  // Nearest first. On a tie, the stronger qualification (earlier in anyOf) wins.
  return out.sort((a, b) => a.meters - b.meters || anyOf.indexOf(a.matched) - anyOf.indexOf(b.matched))
}

// Fill every need with a different person. A greedy pick can waste the closest EMT on a CPR slot,
// so this tries the combinations of the few nearest candidates for each need and keeps the one
// that fills the most needs, then gets the first person there soonest, then the last, then the total.
export function assign(
  type: Pick<IncidentType, "needs">,
  at: Point,
  roster: Responder[],
  s: Settings = DEFAULT_SETTINGS,
  exclude: ReadonlySet<string> = new Set(),
): Slot[] {
  // Bigger calls compare fewer people per role so planning stays instant.
  const top = Math.max(1, Math.min(type.needs.length > 4 ? 3 : 12, Math.round(s.candidates)))
  const lists = type.needs.map((n) => candidatesFor(n.anyOf, at, roster, s, exclude).slice(0, top))

  let best: (Candidate | null)[] | null = null
  let bestScore: number[] | null = null
  const pick: (Candidate | null)[] = []
  const used = new Set<string>()

  const score = (combo: (Candidate | null)[]) => {
    const secs = combo.filter((c): c is Candidate => c !== null).map((c) => c.seconds)
    return [
      -secs.length,
      secs.length ? Math.min(...secs) : Infinity,
      secs.length ? Math.max(...secs) : Infinity,
      secs.reduce((a, b) => a + b, 0),
    ]
  }
  const better = (a: number[], b: number[]) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]
    return false
  }

  const walk = (i: number) => {
    if (i === lists.length) {
      const sc = score(pick)
      if (!bestScore || better(sc, bestScore)) {
        best = [...pick]
        bestScore = sc
      }
      return
    }
    for (const c of lists[i]) {
      if (used.has(c.responder.id)) continue
      used.add(c.responder.id)
      pick.push(c)
      walk(i + 1)
      pick.pop()
      used.delete(c.responder.id)
    }
    // Leaving a need empty is always tried too, so one hard-to-fill role can't block the others.
    pick.push(null)
    walk(i + 1)
    pick.pop()
  }
  walk(0)

  const chosen: (Candidate | null)[] = best ?? type.needs.map(() => null)
  return type.needs.map((need, i) => ({ need, pick: chosen[i] ?? null }))
}

export function firstArrival(slots: Slot[]) {
  const secs = slots.flatMap((sl) => (sl.pick ? [sl.pick.seconds] : []))
  return secs.length ? Math.min(...secs) : null
}

// The Relay plan, plus what a department-only dispatch would have sent, for comparison.
export function planDispatch(type: IncidentType, at: Point, roster: Responder[], s: Settings = DEFAULT_SETTINGS): Plan {
  const slots = assign(type, at, roster, s)
  const deptSlots = assign(type, at, roster.filter((r) => r.dept === type.homeDept), s)
  return {
    slots,
    firstArrival: firstArrival(slots),
    deptOnly: { slots: deptSlots, firstArrival: firstArrival(deptSlots) },
  }
}

// Swap one slot's pick for another candidate the dispatcher chose, keeping everyone else.
export function overrideSlot(plan: Plan, index: number, pick: Candidate | null): Plan {
  const slots = plan.slots.map((sl, i) => (i === index ? { ...sl, pick } : sl))
  return { ...plan, slots, firstArrival: firstArrival(slots) }
}

export function formatEta(seconds: number) {
  if (seconds < 60) return `${seconds} s`
  const m = Math.floor(seconds / 60)
  const sec = seconds % 60
  return sec ? `${m} min ${sec} s` : `${m} min`
}

export function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = total % 60
  if (h) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
  return `${m}:${String(sec).padStart(2, "0")}`
}
