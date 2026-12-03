import type { AssignState, Incident, Plan, Point, Responder, Status } from "./types.ts"
import { SEED_ROSTER, incidentType } from "./venue.ts"

export type State = { roster: Responder[]; incidents: Incident[]; seq: number }

export const initialState = (): State => ({
  roster: SEED_ROSTER.map((r) => ({ ...r, pos: { ...r.pos }, quals: [...r.quals] })),
  incidents: [],
  seq: 1,
})

export type Action =
  | { type: "dispatch"; typeId: string; at: Point; place: string; note: string; plan: Plan; now: number }
  | { type: "advance"; incidentId: string; responderId: string; now: number }
  | { type: "close"; incidentId: string; now: number }
  | { type: "setStatus"; responderId: string; status: Status }
  | { type: "load"; state: State }
  | { type: "reset" }

const NEXT: Record<AssignState, AssignState | null> = {
  notified: "accepted",
  accepted: "on scene",
  "on scene": null,
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "dispatch": {
      const t = incidentType(action.typeId)
      const picks = action.plan.slots.filter((s) => s.pick)
      const ids = new Set(picks.map((s) => s.pick!.responder.id))
      // Someone may have gone on break between planning and pressing dispatch.
      const stale = picks.some(
        (s) => state.roster.find((r) => r.id === s.pick!.responder.id)?.status !== "available",
      )
      if (stale) return state
      const id = `INC-${String(state.seq).padStart(3, "0")}`
      const incident: Incident = {
        id,
        typeId: t.id,
        at: action.at,
        place: action.place,
        note: action.note,
        createdAt: action.now,
        status: "open",
        assigned: picks.map((s) => ({
          responderId: s.pick!.responder.id,
          need: s.need.label,
          state: "notified",
          meters: s.pick!.meters,
          seconds: s.pick!.seconds,
        })),
        unfilled: action.plan.slots.filter((s) => !s.pick).map((s) => s.need.label),
        log: [
          { t: action.now, text: `${t.label} reported at ${action.place}` },
          ...picks.map((s) => ({
            t: action.now,
            text: `Sent ${s.pick!.responder.name} (${s.pick!.responder.dept}) for ${s.need.label.toLowerCase()} by ${s.pick!.responder.radio ? "radio" : "app"}`,
          })),
          ...action.plan.slots
            .filter((s) => !s.pick)
            .map((s) => ({ t: action.now, text: `Nobody available for ${s.need.label.toLowerCase()}. Escalated to command.` })),
        ],
      }
      return {
        ...state,
        seq: state.seq + 1,
        incidents: [incident, ...state.incidents],
        roster: state.roster.map((r) => (ids.has(r.id) ? { ...r, status: "assigned" } : r)),
      }
    }
    case "advance": {
      return {
        ...state,
        incidents: state.incidents.map((inc) => {
          if (inc.id !== action.incidentId || inc.status !== "open") return inc
          let text = ""
          const assigned = inc.assigned.map((a) => {
            if (a.responderId !== action.responderId) return a
            const next = NEXT[a.state]
            if (!next) return a
            const who = state.roster.find((r) => r.id === a.responderId)?.name ?? a.responderId
            text = next === "accepted" ? `${who} accepted` : `${who} on scene`
            return { ...a, state: next }
          })
          return text ? { ...inc, assigned, log: [...inc.log, { t: action.now, text }] } : inc
        }),
      }
    }
    case "close": {
      const inc = state.incidents.find((i) => i.id === action.incidentId)
      if (!inc || inc.status !== "open") return state
      const ids = new Set(inc.assigned.map((a) => a.responderId))
      return {
        ...state,
        incidents: state.incidents.map((i) =>
          i.id === inc.id
            ? { ...i, status: "closed", log: [...i.log, { t: action.now, text: "Closed. Responders back in service." }] }
            : i,
        ),
        // Responders clear from where the incident was, so the next plan starts from there.
        roster: state.roster.map((r) =>
          ids.has(r.id) && r.status === "assigned" ? { ...r, status: "available", pos: { ...inc.at } } : r,
        ),
      }
    }
    case "setStatus": {
      return {
        ...state,
        roster: state.roster.map((r) =>
          // An assigned responder is released by closing the incident, not from the roster.
          r.id === action.responderId && r.status !== "assigned" ? { ...r, status: action.status } : r,
        ),
      }
    }
    case "load":
      return action.state
    case "reset":
      return initialState()
  }
}
