export type Department = "EMS" | "Security" | "Event staff" | "Parking"

export type Qual =
  | "Paramedic"
  | "EMT"
  | "CPR/AED"
  | "First aid"
  | "Crowd control"
  | "Lost child"
  | "Facilities"

export type Status = "available" | "assigned" | "break" | "off"

export type Point = { x: number; y: number }

export type Responder = {
  id: string
  name: string
  dept: Department
  quals: Qual[]
  status: Status
  pos: Point
  post: string
  radio: boolean
}

export type Requirement = { label: string; anyOf: Qual[] }

export type IncidentType = {
  id: string
  label: string
  priority: 1 | 2 | 3
  // The department that would get this call under a department-only setup.
  homeDept: Department
  needs: Requirement[]
}

export type Candidate = {
  responder: Responder
  meters: number
  seconds: number
  matched: Qual
}

export type Slot = { need: Requirement; pick: Candidate | null }

export type Plan = {
  slots: Slot[]
  firstArrival: number | null
  deptOnly: { slots: Slot[]; firstArrival: number | null }
}

export type AssignState = "notified" | "accepted" | "on scene"

export type Assignment = {
  responderId: string
  need: string
  state: AssignState
  meters: number
  seconds: number
}

export type Incident = {
  id: string
  typeId: string
  at: Point
  place: string
  note: string
  createdAt: number
  status: "open" | "closed"
  assigned: Assignment[]
  unfilled: string[]
  log: { t: number; text: string }[]
}
