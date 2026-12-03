import type { Candidate, IncidentType, Plan, Point, Qual, Responder, Slot } from "./types.ts"

// Straight-line distance times a detour factor, since nobody walks through a wall.
// The numbers are estimates for the demo venue, not measured walking routes.
export const DETOUR = 1.3
export const WALK_MPS = 1.3

export function walkMeters(a: Point, b: Point) {
  return Math.round(Math.hypot(a.x - b.x, a.y - b.y) * DETOUR)
}

export function walkSeconds(meters: number) {
  return Math.round(meters / WALK_MPS)
}

// Every available responder who can fill one need, nearest first.
export function candidatesFor(
  anyOf: readonly Qual[],
  at: Point,
  roster: Responder[],
): Candidate[] {
  const out: Candidate[] = []
  for (const r of roster) {
    if (r.status !== "available") continue
    const matched = anyOf.find((q) => r.quals.includes(q))
    if (!matched) continue
    const meters = walkMeters(r.pos, at)
    out.push({ responder: r, meters, seconds: walkSeconds(meters), matched })
  }
  // Nearest first. On a tie, the stronger qualification (earlier in anyOf) wins.
  return out.sort(
    (a, b) => a.meters - b.meters || anyOf.indexOf(a.matched) - anyOf.indexOf(b.matched),
  )
}

const TOP = 6

// Fill every need with a different person. A greedy pick can waste the closest EMT on
// a CPR slot, so this tries the combinations of the few nearest candidates for each need
// and keeps the one where the first person arrives soonest, then the last, then the total.
export function assign(type: IncidentType, at: Point, roster: Responder[]): Slot[] {
  const lists = type.needs.map((n) => candidatesFor(n.anyOf, at, roster).slice(0, TOP))

  let best: (Candidate | null)[] | null = null
  let bestScore: number[] | null = null

  const pick: (Candidate | null)[] = []
  const used = new Set<string>()

  const score = (combo: (Candidate | null)[]) => {
    const secs = combo.filter((c): c is Candidate => c !== null).map((c) => c.seconds)
    const filled = secs.length
    return [
      -filled, // fill as many needs as possible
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
      const s = score(pick)
      if (!bestScore || better(s, bestScore)) {
        best = [...pick]
        bestScore = s
      }
      return
    }
    let any = false
    for (const c of lists[i]) {
      if (used.has(c.responder.id)) continue
      any = true
      used.add(c.responder.id)
      pick.push(c)
      walk(i + 1)
      pick.pop()
      used.delete(c.responder.id)
    }
    // Leave the need empty only when nobody is left for it.
    if (!any) {
      pick.push(null)
      walk(i + 1)
      pick.pop()
    }
  }
  walk(0)

  const chosen: (Candidate | null)[] = best ?? type.needs.map(() => null)
  return type.needs.map((need, i) => ({ need, pick: chosen[i] ?? null }))
}

function firstArrival(slots: Slot[]) {
  const secs = slots.flatMap((s) => (s.pick ? [s.pick.seconds] : []))
  return secs.length ? Math.min(...secs) : null
}

// The Relay plan, plus what a department-only dispatch would have sent, for comparison.
export function planDispatch(type: IncidentType, at: Point, roster: Responder[]): Plan {
  const slots = assign(type, at, roster)
  const deptRoster = roster.filter((r) => r.dept === type.homeDept)
  const deptSlots = assign(type, at, deptRoster)
  return {
    slots,
    firstArrival: firstArrival(slots),
    deptOnly: { slots: deptSlots, firstArrival: firstArrival(deptSlots) },
  }
}

export function formatEta(seconds: number) {
  if (seconds < 60) return `${seconds} s`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s ? `${m} min ${s} s` : `${m} min`
}
