import { test } from "node:test"
import assert from "node:assert/strict"
import { assign, planDispatch, walkMeters } from "../mvp/lib/routing.ts"
import { reducer, initialState } from "../mvp/lib/store.ts"
import { SEED_ROSTER, incidentType } from "../mvp/lib/venue.ts"
import type { Responder } from "../mvp/lib/types.ts"

const person = (id: string, x: number, y: number, quals: Responder["quals"], extra: Partial<Responder> = {}): Responder => ({
  id,
  name: id,
  dept: "EMS",
  quals,
  status: "available",
  pos: { x, y },
  post: "",
  radio: true,
  ...extra,
})

test("sends the nearest qualified responder across departments", () => {
  // Tailgate lot: the EMT on a parking post is much closer than anyone at the first aid station.
  const plan = planDispatch(incidentType("injury"), { x: 80, y: 340 }, SEED_ROSTER)
  assert.equal(plan.slots[0].pick?.responder.name, "Eli D.")
  assert.equal(plan.slots[0].pick?.responder.dept, "Parking")
  assert.ok(plan.deptOnly.firstArrival! > plan.firstArrival!)
})

test("skips people who are on break, off duty or already assigned", () => {
  const roster = [
    person("near", 0, 0, ["EMT"], { status: "break" }),
    person("busy", 1, 0, ["EMT"], { status: "assigned" }),
    person("far", 100, 0, ["EMT"]),
  ]
  const [slot] = assign(incidentType("injury"), { x: 0, y: 0 }, roster)
  assert.equal(slot.pick?.responder.id, "far")
})

test("keeps the EMT on the EMT slot and fills CPR with someone else", () => {
  const roster = [
    person("emt", 10, 0, ["EMT", "CPR/AED"]),
    person("usher", 5, 0, ["CPR/AED"], { dept: "Event staff" }),
  ]
  const slots = assign(incidentType("cardiac"), { x: 0, y: 0 }, roster)
  assert.equal(slots[0].pick?.responder.id, "emt")
  assert.equal(slots[1].pick?.responder.id, "usher")
})

test("never sends the same person twice and flags what it can't fill", () => {
  const roster = [person("only", 0, 0, ["Crowd control"], { dept: "Security" })]
  const slots = assign(incidentType("fight"), { x: 0, y: 0 }, roster)
  assert.equal(slots.filter((s) => s.pick).length, 1)
  assert.equal(slots.filter((s) => !s.pick).length, 1)
})

test("picks the pair where both arrive soonest", () => {
  // X can do either slot. Sending X as the EMT and Z for CPR beats sending Y as the EMT.
  const roster = [
    person("X", 100, 0, ["EMT", "CPR/AED"]),
    person("Y", 300, 0, ["EMT"]),
    person("Z", 120, 0, ["CPR/AED"], { dept: "Event staff" }),
  ]
  const slots = assign(incidentType("cardiac"), { x: 0, y: 0 }, roster)
  assert.deepEqual(slots.map((s) => s.pick?.responder.id), ["X", "Z"])
})

test("distance includes the detour factor", () => {
  assert.equal(walkMeters({ x: 0, y: 0 }, { x: 100, y: 0 }), 130)
})

test("dispatch, advance and close move responders through their states", () => {
  let s = initialState()
  const at = { x: 80, y: 340 }
  const plan = planDispatch(incidentType("injury"), at, s.roster)
  s = reducer(s, { type: "dispatch", typeId: "injury", at, place: "Tailgate lot", note: "", plan, now: 1 })
  const inc = s.incidents[0]
  const rid = inc.assigned[0].responderId
  assert.equal(s.roster.find((r) => r.id === rid)?.status, "assigned")

  s = reducer(s, { type: "advance", incidentId: inc.id, responderId: rid, now: 2 })
  s = reducer(s, { type: "advance", incidentId: inc.id, responderId: rid, now: 3 })
  assert.equal(s.incidents[0].assigned[0].state, "on scene")

  s = reducer(s, { type: "close", incidentId: inc.id, now: 4 })
  const r = s.roster.find((x) => x.id === rid)!
  assert.equal(r.status, "available")
  assert.deepEqual(r.pos, at)
})

test("a stale plan does not dispatch someone who went on break", () => {
  let s = initialState()
  const at = { x: 80, y: 340 }
  const plan = planDispatch(incidentType("injury"), at, s.roster)
  s = reducer(s, { type: "setStatus", responderId: plan.slots[0].pick!.responder.id, status: "break" })
  const after = reducer(s, { type: "dispatch", typeId: "injury", at, place: "x", note: "", plan, now: 1 })
  assert.equal(after.incidents.length, 0)
})
