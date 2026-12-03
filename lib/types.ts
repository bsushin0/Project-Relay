// Types for the full app. The first version (the idea page) keeps its own copy in mvp/lib.

export type Point = { x: number; y: number }

export type Status = "available" | "assigned" | "break" | "off"

export type Department = { name: string; color: string }

export type Responder = {
  id: string
  name: string
  dept: string
  quals: string[]
  status: Status
  pos: Point
  post: string
  radio: boolean
  callsign?: string
  phone?: string
}

export type Requirement = { label: string; anyOf: string[] }

export type IncidentType = {
  id: string
  label: string
  priority: 1 | 2 | 3
  // The department that would get this call under a department-only setup.
  homeDept: string
  needs: Requirement[]
}

export type Place = { id: string; name: string; at: Point }

export type Venue = {
  name: string
  // Size of the map in meters. Every point in the app is in these units.
  width: number
  height: number
  // "stadium" draws the built-in demo stadium. "image" uses a map the user uploaded.
  background: "stadium" | "image" | "blank"
  imageId?: string
  places: Place[]
}

export type Settings = {
  walkMps: number // walking speed in meters per second
  detour: number // straight-line distance times this, since nobody walks through a wall
  candidates: number // how many of the nearest people per role the planner compares
}

export type Candidate = {
  responder: Responder
  meters: number
  seconds: number
  matched: string
}

export type Slot = { need: Requirement; pick: Candidate | null }

export type Plan = {
  slots: Slot[]
  firstArrival: number | null
  deptOnly: { slots: Slot[]; firstArrival: number | null }
}

export type AssignState = "notified" | "accepted" | "on scene" | "declined" | "cleared"

export type Assignment = {
  responderId: string
  need: string
  state: AssignState
  meters: number
  seconds: number
  notifiedAt: number
  acceptedAt?: number
  onSceneAt?: number
  endedAt?: number
}

export type Disposition = "Treated on scene" | "Transported" | "Refused care" | "Resolved" | "Unfounded" | "Handed to outside agency"

export type LogEntry = { t: number; text: string }

export type Incident = {
  id: string
  typeId: string
  typeLabel: string
  priority: 1 | 2 | 3
  at: Point
  place: string
  note: string
  createdAt: number
  status: "open" | "closed"
  closedAt?: number
  disposition?: Disposition
  assigned: Assignment[]
  unfilled: string[]
  // Estimated arrival of the first person under Relay and under a department-only dispatch, in seconds.
  estimate: { relay: number | null; deptOnly: number | null }
  log: LogEntry[]
}

export type Workspace = {
  id: string
  name: string
  date: string // yyyy-mm-dd of the event
  createdAt: number
  venue: Venue
  departments: Department[]
  quals: string[]
  types: IncidentType[]
  roster: Responder[]
  incidents: Incident[]
  settings: Settings
  seq: number
  sample?: boolean
}
