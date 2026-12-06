import type { Department, Disposition, Incident, Plan, Point, Responder, Settings, Status, Venue, Workspace, IncidentType, Place } from "./types.ts"

export type Move = "accept" | "decline" | "onScene" | "clear"

export type Action =
  | { type: "dispatch"; typeId: string; at: Point; place: string; note: string; plan: Plan; now: number }
  | { type: "respond"; incidentId: string; responderId: string; move: Move; now: number; via?: "app" | "console" }
  | { type: "addHelp"; incidentId: string; need: string; responderId: string; meters: number; seconds: number; now: number }
  | { type: "close"; incidentId: string; disposition: Disposition; now: number }
  | { type: "note"; incidentId: string; text: string; now: number }
  | { type: "setStatus"; responderId: string; status: Status }
  | { type: "moveResponder"; responderId: string; pos: Point; post?: string }
  | { type: "saveResponder"; responder: Responder }
  | { type: "deleteResponder"; responderId: string }
  | { type: "importRoster"; roster: Responder[]; mode: "replace" | "merge" }
  | { type: "saveType"; incidentType: IncidentType }
  | { type: "deleteType"; typeId: string }
  | { type: "savePlace"; place: Place }
  | { type: "deletePlace"; placeId: string }
  | { type: "setVenue"; patch: Partial<Venue> }
  | { type: "setMeta"; name?: string; date?: string }
  | { type: "setSettings"; settings: Settings }
  | { type: "setDepartments"; departments: Department[] }
  | { type: "setQuals"; quals: string[] }
  | { type: "clearIncidents" }

const nameOf = (w: Workspace, id: string) => w.roster.find((r) => r.id === id)?.name ?? id

const ACTIVE = new Set(["notified", "accepted", "on scene"])

function freeAt(w: Workspace, ids: Set<string>, at: Point): Responder[] {
  // People clear from where the incident was, so the next plan starts from there.
  return w.roster.map((r) => (ids.has(r.id) && r.status === "assigned" ? { ...r, status: "available", pos: { ...at } } : r))
}

function updateIncident(w: Workspace, id: string, fn: (i: Incident) => Incident): Workspace {
  return { ...w, incidents: w.incidents.map((i) => (i.id === id ? fn(i) : i)) }
}

export function reducer(w: Workspace, a: Action): Workspace {
  switch (a.type) {
    case "dispatch": {
      const t = w.types.find((x) => x.id === a.typeId)
      if (!t) return w
      const picks = a.plan.slots.filter((s) => s.pick)
      // Someone may have gone on break or taken another call between planning and pressing dispatch.
      const stale = picks.some((s) => w.roster.find((r) => r.id === s.pick!.responder.id)?.status !== "available")
      const ids = new Set(picks.map((s) => s.pick!.responder.id))
      if (stale || ids.size !== picks.length) return w
      const id = `INC-${String(w.seq).padStart(3, "0")}`
      const incident: Incident = {
        id,
        typeId: t.id,
        typeLabel: t.label,
        priority: t.priority,
        at: { ...a.at },
        place: a.place,
        note: a.note,
        createdAt: a.now,
        status: "open",
        assigned: picks.map((s) => ({
          responderId: s.pick!.responder.id,
          need: s.need.label,
          state: "notified",
          meters: s.pick!.meters,
          seconds: s.pick!.seconds,
          notifiedAt: a.now,
        })),
        unfilled: a.plan.slots.filter((s) => !s.pick).map((s) => s.need.label),
        estimate: { relay: a.plan.firstArrival, deptOnly: a.plan.deptOnly.firstArrival },
        log: [
          { t: a.now, text: `${t.label} reported at ${a.place}${a.note ? ` (${a.note})` : ""}` },
          ...picks.map((s) => ({
            t: a.now,
            text: `Sent ${s.pick!.responder.name} (${s.pick!.responder.dept}) for ${s.need.label.toLowerCase()} by ${s.pick!.responder.radio ? "radio" : "app"}`,
          })),
          ...a.plan.slots.filter((s) => !s.pick).map((s) => ({ t: a.now, text: `Nobody available for ${s.need.label.toLowerCase()}. Escalated to command.` })),
        ],
      }
      return {
        ...w,
        seq: w.seq + 1,
        incidents: [incident, ...w.incidents],
        roster: w.roster.map((r) => (ids.has(r.id) ? { ...r, status: "assigned" } : r)),
      }
    }

    case "respond": {
      const inc = w.incidents.find((i) => i.id === a.incidentId)
      const asg = inc?.assigned.find((x) => x.responderId === a.responderId && ACTIVE.has(x.state))
      if (!inc || inc.status !== "open" || !asg) return w
      const who = nameOf(w, a.responderId)
      const via = a.via === "app" ? " in the app" : ""
      let next = asg
      let text = ""
      let roster = w.roster
      let unfilled = inc.unfilled
      if (a.move === "accept" && asg.state === "notified") {
        next = { ...asg, state: "accepted", acceptedAt: a.now }
        text = `${who} accepted${via}`
      } else if (a.move === "onScene" && (asg.state === "notified" || asg.state === "accepted")) {
        next = { ...asg, state: "on scene", acceptedAt: asg.acceptedAt ?? a.now, onSceneAt: a.now }
        text = `${who} on scene${via}`
      } else if (a.move === "decline" && asg.state === "notified") {
        next = { ...asg, state: "declined", endedAt: a.now }
        text = `${who} can't take it${via}. ${asg.need} needs someone else.`
        roster = roster.map((r) => (r.id === a.responderId && r.status === "assigned" ? { ...r, status: "available" } : r))
        unfilled = [...unfilled, asg.need]
      } else if (a.move === "clear" && asg.state !== "notified") {
        next = { ...asg, state: "cleared", endedAt: a.now }
        text = `${who} cleared${via}`
        roster = freeAt({ ...w, roster }, new Set([a.responderId]), inc.at)
      } else return w
      return {
        ...updateIncident(w, inc.id, (i) => ({
          ...i,
          unfilled,
          assigned: i.assigned.map((x) => (x === asg ? next : x)),
          log: [...i.log, { t: a.now, text }],
        })),
        roster,
      }
    }

    case "addHelp": {
      const inc = w.incidents.find((i) => i.id === a.incidentId)
      const r = w.roster.find((x) => x.id === a.responderId)
      if (!inc || inc.status !== "open" || !r || r.status !== "available") return w
      const k = inc.unfilled.indexOf(a.need)
      return {
        ...updateIncident(w, inc.id, (i) => ({
          ...i,
          unfilled: k >= 0 ? [...i.unfilled.slice(0, k), ...i.unfilled.slice(k + 1)] : i.unfilled,
          assigned: [...i.assigned, { responderId: r.id, need: a.need, state: "notified", meters: a.meters, seconds: a.seconds, notifiedAt: a.now }],
          log: [...i.log, { t: a.now, text: `Sent ${r.name} (${r.dept}) for ${a.need.toLowerCase()} by ${r.radio ? "radio" : "app"}` }],
        })),
        roster: w.roster.map((x) => (x.id === r.id ? { ...x, status: "assigned" } : x)),
      }
    }

    case "close": {
      const inc = w.incidents.find((i) => i.id === a.incidentId)
      if (!inc || inc.status !== "open") return w
      const ids = new Set(inc.assigned.filter((x) => ACTIVE.has(x.state)).map((x) => x.responderId))
      return {
        ...updateIncident(w, inc.id, (i) => ({
          ...i,
          status: "closed",
          closedAt: a.now,
          disposition: a.disposition,
          assigned: i.assigned.map((x) => (ACTIVE.has(x.state) ? { ...x, state: "cleared", endedAt: a.now } : x)),
          log: [...i.log, { t: a.now, text: `Closed: ${a.disposition}. Responders back in service.` }],
        })),
        roster: freeAt(w, ids, inc.at),
      }
    }

    case "note": {
      const text = a.text.trim()
      if (!text) return w
      return updateIncident(w, a.incidentId, (i) => ({ ...i, log: [...i.log, { t: a.now, text: `Note: ${text}` }] }))
    }

    case "setStatus":
      // An assigned responder is released by the incident, not from the roster.
      return { ...w, roster: w.roster.map((r) => (r.id === a.responderId && r.status !== "assigned" ? { ...r, status: a.status } : r)) }

    case "moveResponder":
      return { ...w, roster: w.roster.map((r) => (r.id === a.responderId ? { ...r, pos: { ...a.pos }, post: a.post ?? r.post } : r)) }

    case "saveResponder": {
      const exists = w.roster.some((r) => r.id === a.responder.id)
      const keepStatus = (r: Responder) => (r.status === "assigned" ? { ...a.responder, status: "assigned" as const } : a.responder)
      return { ...w, roster: exists ? w.roster.map((r) => (r.id === a.responder.id ? keepStatus(r) : r)) : [...w.roster, a.responder] }
    }

    case "deleteResponder":
      return { ...w, roster: w.roster.filter((r) => r.id !== a.responderId || r.status === "assigned") }

    case "importRoster": {
      if (a.mode === "replace") {
        // People on a live call stay, so an open incident never points at nobody.
        const busy = w.roster.filter((r) => r.status === "assigned")
        const busyIds = new Set(busy.map((r) => r.id))
        return { ...w, roster: [...busy, ...a.roster.filter((r) => !busyIds.has(r.id))] }
      }
      const byName = new Map(w.roster.map((r) => [r.name.toLowerCase(), r]))
      const roster = [...w.roster]
      for (const r of a.roster) {
        const old = byName.get(r.name.toLowerCase())
        if (old) {
          const i = roster.indexOf(old)
          roster[i] = { ...r, id: old.id, status: old.status === "assigned" ? "assigned" : r.status }
        } else roster.push(r)
      }
      return { ...w, roster }
    }

    case "saveType": {
      const exists = w.types.some((t) => t.id === a.incidentType.id)
      return { ...w, types: exists ? w.types.map((t) => (t.id === a.incidentType.id ? a.incidentType : t)) : [...w.types, a.incidentType] }
    }

    case "deleteType":
      return w.types.length <= 1 ? w : { ...w, types: w.types.filter((t) => t.id !== a.typeId) }

    case "savePlace": {
      const places = w.venue.places
      const exists = places.some((p) => p.id === a.place.id)
      return { ...w, venue: { ...w.venue, places: exists ? places.map((p) => (p.id === a.place.id ? a.place : p)) : [...places, a.place] } }
    }

    case "deletePlace":
      return { ...w, venue: { ...w.venue, places: w.venue.places.filter((p) => p.id !== a.placeId) } }

    case "setVenue":
      return { ...w, venue: { ...w.venue, ...a.patch } }

    case "setMeta":
      return { ...w, name: a.name ?? w.name, date: a.date ?? w.date }

    case "setSettings":
      return { ...w, settings: a.settings }

    case "setDepartments":
      return a.departments.length ? { ...w, departments: a.departments } : w

    case "setQuals":
      return { ...w, quals: a.quals }

    case "clearIncidents": {
      const busy = new Set(w.incidents.filter((i) => i.status === "open").flatMap((i) => i.assigned.filter((x) => ACTIVE.has(x.state)).map((x) => x.responderId)))
      return { ...w, incidents: [], seq: 1, roster: w.roster.map((r) => (busy.has(r.id) ? { ...r, status: "available" } : r)) }
    }
  }
}

// Responders a console window should show as getting a call in the app.
export function activeAssignmentsFor(w: Workspace, responderId: string) {
  return w.incidents
    .filter((i) => i.status === "open")
    .flatMap((i) => i.assigned.filter((x) => x.responderId === responderId && ACTIVE.has(x.state)).map((x) => ({ incident: i, assignment: x })))
}
