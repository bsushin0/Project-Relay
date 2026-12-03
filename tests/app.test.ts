import { test } from "node:test"
import assert from "node:assert/strict"
import { assign, overrideSlot, planDispatch } from "../lib/routing.ts"
import { reducer } from "../lib/store.ts"
import { blankWorkspace, sampleWorkspace } from "../lib/seed.ts"
import { parseCsv, rosterFromCsv, rosterToCsv, incidentsToCsv } from "../lib/csv.ts"
import { buildReport, median } from "../lib/report.ts"
import type { Workspace } from "../lib/types.ts"

const typeOf = (w: Workspace, id: string) => w.types.find((t) => t.id === id)!

function dispatched(w: Workspace, typeId: string, at = { x: 80, y: 340 }, now = 1_000) {
  const plan = planDispatch(typeOf(w, typeId), at, w.roster, w.settings)
  return reducer(w, { type: "dispatch", typeId, at, place: "Tailgate lot", note: "", plan, now })
}

test("the sample event sends the parking EMT to the tailgate lot", () => {
  const w = sampleWorkspace()
  const plan = planDispatch(typeOf(w, "injury"), { x: 80, y: 340 }, w.roster, w.settings)
  assert.equal(plan.slots[0].pick?.responder.name, "Eli D.")
  assert.ok(plan.deptOnly.firstArrival! > plan.firstArrival!)
})

test("faster walking speed means shorter times", () => {
  const w = sampleWorkspace()
  const slow = planDispatch(typeOf(w, "injury"), { x: 80, y: 340 }, w.roster, w.settings)
  const fast = planDispatch(typeOf(w, "injury"), { x: 80, y: 340 }, w.roster, { ...w.settings, walkMps: 2.6 })
  assert.ok(fast.firstArrival! < slow.firstArrival!)
})

test("one role nobody can fill doesn't block the others", () => {
  const w = sampleWorkspace()
  const slots = assign({ needs: [{ label: "Hazmat", anyOf: ["Hazmat"] }, { label: "EMT", anyOf: ["EMT"] }] }, { x: 300, y: 200 }, w.roster, w.settings)
  assert.equal(slots[0].pick, null)
  assert.ok(slots[1].pick)
})

test("the dispatcher can override a pick", () => {
  const w = sampleWorkspace()
  const plan = planDispatch(typeOf(w, "injury"), { x: 80, y: 340 }, w.roster, w.settings)
  const priya = w.roster.find((r) => r.name === "Priya S.")!
  const next = overrideSlot(plan, 0, { responder: priya, meters: 300, seconds: 230, matched: "EMT" })
  assert.equal(next.slots[0].pick?.responder.name, "Priya S.")
  assert.equal(next.firstArrival, 230)
})

test("dispatch marks people assigned and logs it", () => {
  const w = dispatched(sampleWorkspace(), "cardiac")
  const inc = w.incidents[0]
  assert.equal(inc.id, "INC-001")
  assert.equal(inc.assigned.length, 2)
  for (const a of inc.assigned) assert.equal(w.roster.find((r) => r.id === a.responderId)?.status, "assigned")
  assert.ok(inc.estimate.relay !== null)
})

test("a decline frees the person and puts the role back up, then send more help fills it", () => {
  let w = dispatched(sampleWorkspace(), "injury")
  const inc = w.incidents[0]
  const first = inc.assigned[0]
  w = reducer(w, { type: "respond", incidentId: inc.id, responderId: first.responderId, move: "decline", now: 2_000, via: "app" })
  assert.equal(w.roster.find((r) => r.id === first.responderId)?.status, "available")
  assert.deepEqual(w.incidents[0].unfilled, [first.need])
  assert.match(w.incidents[0].log.at(-1)!.text, /in the app/)

  const helper = w.roster.find((r) => r.name === "Priya S.")!
  w = reducer(w, { type: "addHelp", incidentId: inc.id, need: first.need, responderId: helper.id, meters: 300, seconds: 230, now: 3_000 })
  assert.deepEqual(w.incidents[0].unfilled, [])
  assert.equal(w.roster.find((r) => r.id === helper.id)?.status, "assigned")
})

test("accept, on scene and close record times and release responders where the call was", () => {
  let w = dispatched(sampleWorkspace(), "injury", { x: 80, y: 340 }, 1_000)
  const inc = w.incidents[0]
  const id = inc.assigned[0].responderId
  w = reducer(w, { type: "respond", incidentId: inc.id, responderId: id, move: "accept", now: 1_500 })
  w = reducer(w, { type: "respond", incidentId: inc.id, responderId: id, move: "onScene", now: 61_000 })
  w = reducer(w, { type: "close", incidentId: inc.id, disposition: "Treated on scene", now: 300_000 })
  const done = w.incidents[0]
  assert.equal(done.status, "closed")
  assert.equal(done.assigned[0].state, "cleared")
  const r = w.roster.find((x) => x.id === id)!
  assert.equal(r.status, "available")
  assert.deepEqual(r.pos, { x: 80, y: 340 })
  const rep = buildReport(w, 400_000)
  assert.equal(rep.medianToScene, 60_000)
  assert.equal(rep.medianToAccept, 500)
  assert.equal(rep.byDisposition[0].label, "Treated on scene")
  assert.equal(rep.crossDept, 1) // Eli is in Parking, the call belongs to EMS
})

test("a stale plan is refused", () => {
  const w0 = sampleWorkspace()
  const plan = planDispatch(typeOf(w0, "injury"), { x: 80, y: 340 }, w0.roster, w0.settings)
  const w1 = reducer(w0, { type: "setStatus", responderId: plan.slots[0].pick!.responder.id, status: "break" })
  const w2 = reducer(w1, { type: "dispatch", typeId: "injury", at: { x: 80, y: 340 }, place: "", note: "", plan, now: 1 })
  assert.equal(w2.incidents.length, 0)
})

test("people on a call can't be deleted or replaced by an import", () => {
  let w = dispatched(sampleWorkspace(), "injury")
  const busy = w.incidents[0].assigned[0].responderId
  w = reducer(w, { type: "deleteResponder", responderId: busy })
  assert.ok(w.roster.some((r) => r.id === busy))
  w = reducer(w, { type: "importRoster", roster: [], mode: "replace" })
  assert.deepEqual(w.roster.map((r) => r.id), [busy])
})

test("CSV parsing handles quotes, commas and blank lines", () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","he said ""hi"""\n\n'), [["a", "b"], ["x, y", 'he said "hi"']])
})

test("roster CSV round trips and places people at a named post", () => {
  const w = sampleWorkspace()
  let n = 0
  const back = rosterFromCsv(rosterToCsv(w.roster), w, () => `id${n++}`)
  assert.equal(back.roster.length, w.roster.length)
  assert.deepEqual(back.roster[0].quals, w.roster[0].quals)
  assert.deepEqual(back.problems, [])

  const csv = "Name,Department,Qualifications,Post\nJordan R.,Medical,EMT; Narcan,Tailgate lot\n,EMS,,\n"
  const res = rosterFromCsv(csv, w, () => "new")
  assert.equal(res.roster.length, 1)
  assert.deepEqual(res.roster[0].pos, { x: 70, y: 350 })
  assert.deepEqual(res.newDepartments, ["Medical"])
  assert.deepEqual(res.newQuals, ["Narcan"])
  assert.equal(res.problems.length, 1)
})

test("merge import updates people by name and keeps their id", () => {
  const w = sampleWorkspace()
  const dana = w.roster[0]
  const next = reducer(w, { type: "importRoster", mode: "merge", roster: [{ ...dana, id: "other", quals: ["EMT"] }] })
  assert.equal(next.roster.length, w.roster.length)
  assert.equal(next.roster[0].id, dana.id)
  assert.deepEqual(next.roster[0].quals, ["EMT"])
})

test("incident CSV has one row per incident", () => {
  const w = dispatched(dispatched(sampleWorkspace(), "injury"), "spill", { x: 300, y: 200 }, 5_000)
  const rows = parseCsv(incidentsToCsv(w.incidents, (id) => id))
  assert.equal(rows.length, 3)
  assert.equal(rows[1][0], "INC-001")
})

test("a blank event starts empty but ready to set up", () => {
  const w = blankWorkspace("  Spring concert ")
  assert.equal(w.name, "Spring concert")
  assert.equal(w.roster.length, 0)
  assert.ok(w.types.length > 0)
})

test("median", () => {
  assert.equal(median([]), null)
  assert.equal(median([3, 1, 2]), 2)
  assert.equal(median([1, 2, 3, 4]), 3)
})
