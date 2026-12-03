import type { IncidentType, Point, Responder } from "./types.ts"

// A made-up stadium on a 600 by 400 meter grid. One unit is one meter.
export const VENUE = { width: 600, height: 400 }

export const PLACES: { name: string; at: Point }[] = [
  { name: "Gate A (north)", at: { x: 300, y: 62 } },
  { name: "Gate B (east)", at: { x: 488, y: 200 } },
  { name: "Gate C (south)", at: { x: 300, y: 338 } },
  { name: "Gate D (west)", at: { x: 112, y: 200 } },
  { name: "North stands", at: { x: 300, y: 112 } },
  { name: "East stands", at: { x: 420, y: 200 } },
  { name: "South stands", at: { x: 300, y: 288 } },
  { name: "West stands", at: { x: 180, y: 200 } },
  { name: "Field", at: { x: 300, y: 200 } },
  { name: "First aid station", at: { x: 372, y: 96 } },
  { name: "Command post", at: { x: 228, y: 96 } },
  { name: "Lot P1", at: { x: 70, y: 55 } },
  { name: "Lot P2", at: { x: 530, y: 55 } },
  { name: "Lot P3", at: { x: 530, y: 350 } },
  { name: "Tailgate lot", at: { x: 70, y: 350 } },
]

export function nearestPlace(p: Point) {
  let best = PLACES[0]
  let d = Infinity
  for (const pl of PLACES) {
    const dd = Math.hypot(pl.at.x - p.x, pl.at.y - p.y)
    if (dd < d) {
      d = dd
      best = pl
    }
  }
  return d < 30 ? best.name : `near ${best.name}`
}

export const INCIDENT_TYPES: IncidentType[] = [
  {
    id: "cardiac",
    label: "Unresponsive / cardiac arrest",
    priority: 1,
    homeDept: "EMS",
    needs: [
      { label: "EMT or paramedic", anyOf: ["Paramedic", "EMT"] },
      { label: "Second rescuer with CPR/AED", anyOf: ["CPR/AED", "EMT", "Paramedic"] },
    ],
  },
  {
    id: "injury",
    label: "Fall or injury",
    priority: 2,
    homeDept: "EMS",
    needs: [{ label: "EMT or first aid", anyOf: ["EMT", "Paramedic", "First aid"] }],
  },
  {
    id: "heat",
    label: "Heat illness",
    priority: 2,
    homeDept: "EMS",
    needs: [{ label: "EMT or first aid", anyOf: ["EMT", "Paramedic", "First aid"] }],
  },
  {
    id: "fight",
    label: "Fight or disturbance",
    priority: 1,
    homeDept: "Security",
    needs: [
      { label: "Crowd control", anyOf: ["Crowd control"] },
      { label: "Second crowd control", anyOf: ["Crowd control"] },
    ],
  },
  {
    id: "child",
    label: "Lost child",
    priority: 2,
    homeDept: "Security",
    needs: [{ label: "Lost child trained", anyOf: ["Lost child"] }],
  },
  {
    id: "spill",
    label: "Spill or slip hazard",
    priority: 3,
    homeDept: "Event staff",
    needs: [{ label: "Facilities", anyOf: ["Facilities"] }],
  },
]

export function incidentType(id: string) {
  return INCIDENT_TYPES.find((t) => t.id === id) ?? INCIDENT_TYPES[0]
}

// A simulated roster. The EMT on a parking post and the CPR-trained ushers are the point:
// the closest person who can help is often not in the department that owns the call.
export const SEED_ROSTER: Responder[] = [
  { id: "r1", name: "Dana K.", dept: "EMS", quals: ["Paramedic", "CPR/AED"], status: "available", pos: { x: 372, y: 96 }, post: "First aid station", radio: true },
  { id: "r2", name: "Luis M.", dept: "EMS", quals: ["EMT", "CPR/AED"], status: "available", pos: { x: 380, y: 104 }, post: "First aid station", radio: true },
  { id: "r3", name: "Priya S.", dept: "EMS", quals: ["EMT", "CPR/AED"], status: "available", pos: { x: 300, y: 330 }, post: "Gate C cart", radio: true },
  { id: "r4", name: "Owen T.", dept: "EMS", quals: ["EMT", "CPR/AED"], status: "break", pos: { x: 372, y: 96 }, post: "First aid station", radio: true },
  { id: "r5", name: "Grace L.", dept: "Security", quals: ["Crowd control", "CPR/AED"], status: "available", pos: { x: 300, y: 66 }, post: "Gate A", radio: true },
  { id: "r6", name: "Marcus J.", dept: "Security", quals: ["Crowd control"], status: "available", pos: { x: 486, y: 196 }, post: "Gate B", radio: true },
  { id: "r7", name: "Hana W.", dept: "Security", quals: ["Crowd control", "Lost child"], status: "available", pos: { x: 228, y: 96 }, post: "Command post", radio: true },
  { id: "r8", name: "Theo B.", dept: "Security", quals: ["Crowd control", "First aid"], status: "available", pos: { x: 180, y: 206 }, post: "West stands", radio: true },
  { id: "r9", name: "Ivy C.", dept: "Security", quals: ["Crowd control"], status: "available", pos: { x: 300, y: 292 }, post: "South stands", radio: true },
  { id: "r10", name: "Sam P.", dept: "Event staff", quals: ["CPR/AED", "Lost child"], status: "available", pos: { x: 420, y: 206 }, post: "Usher, east stands", radio: false },
  { id: "r11", name: "Nia F.", dept: "Event staff", quals: ["First aid"], status: "available", pos: { x: 296, y: 116 }, post: "Usher, north stands", radio: false },
  { id: "r12", name: "Ben A.", dept: "Event staff", quals: ["Facilities"], status: "available", pos: { x: 200, y: 160 }, post: "Concourse, west", radio: true },
  { id: "r13", name: "Rosa G.", dept: "Event staff", quals: ["Facilities", "CPR/AED"], status: "available", pos: { x: 400, y: 260 }, post: "Concourse, southeast", radio: true },
  { id: "r14", name: "Eli D.", dept: "Parking", quals: ["EMT", "CPR/AED"], status: "available", pos: { x: 74, y: 344 }, post: "Tailgate lot", radio: false },
  { id: "r15", name: "June O.", dept: "Parking", quals: ["First aid"], status: "available", pos: { x: 530, y: 60 }, post: "Lot P2", radio: false },
  { id: "r16", name: "Kai N.", dept: "Parking", quals: [], status: "available", pos: { x: 526, y: 346 }, post: "Lot P3", radio: false },
]
