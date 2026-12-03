import type { Incident, Place, Responder, Status, Workspace } from "./types.ts"

// Plain CSV with quoted fields. Enough for a roster exported from a spreadsheet.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  const src = text.replace(/^﻿/, "")
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ",") {
      row.push(cell)
      cell = ""
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++
      row.push(cell)
      if (row.some((x) => x.trim())) rows.push(row)
      row = []
      cell = ""
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x.trim())) rows.push(row)
  return rows
}

const esc = (v: string | number | boolean | undefined) => {
  const s = v === undefined ? "" : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCsv = (rows: (string | number | boolean | undefined)[][]) => rows.map((r) => r.map(esc).join(",")).join("\n") + "\n"

export const ROSTER_HEADER = ["name", "department", "qualifications", "post", "x", "y", "radio", "callsign", "phone", "status"]

export function rosterToCsv(roster: Responder[]) {
  return toCsv([
    ROSTER_HEADER,
    ...roster.map((r) => [r.name, r.dept, r.quals.join("; "), r.post, Math.round(r.pos.x), Math.round(r.pos.y), r.radio ? "yes" : "no", r.callsign, r.phone, r.status === "assigned" ? "available" : r.status]),
  ])
}

export type RosterImport = { roster: Responder[]; problems: string[]; newDepartments: string[]; newQuals: string[] }

const STATUSES: Status[] = ["available", "break", "off"]

// Turns a roster CSV into responders. A post that matches a place on the map puts the person there.
export function rosterFromCsv(text: string, w: Pick<Workspace, "departments" | "quals" | "venue">, makeId: () => string): RosterImport {
  const rows = parseCsv(text)
  const problems: string[] = []
  if (!rows.length) return { roster: [], problems: ["The file is empty."], newDepartments: [], newQuals: [] }
  const head = rows[0].map((h) => h.trim().toLowerCase())
  const col = (name: string, ...alts: string[]) => [name, ...alts].map((n) => head.indexOf(n)).find((i) => i >= 0) ?? -1
  const ci = {
    name: col("name"),
    dept: col("department", "dept"),
    quals: col("qualifications", "quals", "certifications"),
    post: col("post", "position", "location"),
    x: col("x"),
    y: col("y"),
    radio: col("radio"),
    callsign: col("callsign", "call sign", "unit"),
    phone: col("phone"),
    status: col("status"),
  }
  if (ci.name < 0) return { roster: [], problems: ['There is no "name" column.'], newDepartments: [], newQuals: [] }

  const deptNames = new Set(w.departments.map((d) => d.name.toLowerCase()))
  const qualNames = new Map(w.quals.map((q) => [q.toLowerCase(), q]))
  const newDepartments = new Set<string>()
  const newQuals = new Set<string>()
  const places = new Map<string, Place>(w.venue.places.map((p) => [p.name.toLowerCase(), p]))
  const roster: Responder[] = []

  rows.slice(1).forEach((r, n) => {
    const get = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "")
    const name = get(ci.name)
    if (!name) {
      problems.push(`Row ${n + 2} has no name, skipped.`)
      return
    }
    const dept = get(ci.dept) || w.departments[0]?.name || "Staff"
    if (!deptNames.has(dept.toLowerCase())) newDepartments.add(dept)
    const quals = get(ci.quals)
      .split(/[;|]/)
      .map((q) => q.trim())
      .filter(Boolean)
      .map((q) => {
        const known = qualNames.get(q.toLowerCase())
        if (!known) newQuals.add(q)
        return known ?? q
      })
    const post = get(ci.post)
    const place = places.get(post.toLowerCase())
    let x = Number(get(ci.x))
    let y = Number(get(ci.y))
    if (!(get(ci.x) && get(ci.y) && Number.isFinite(x) && Number.isFinite(y))) {
      if (place) ({ x, y } = place.at)
      else {
        x = w.venue.width / 2
        y = w.venue.height / 2
        problems.push(`${name} has no position or known post, so they start in the middle of the map.`)
      }
    }
    const st = get(ci.status).toLowerCase() as Status
    roster.push({
      id: makeId(),
      name,
      dept,
      quals,
      post: post || place?.name || "",
      pos: { x: Math.min(w.venue.width, Math.max(0, x)), y: Math.min(w.venue.height, Math.max(0, y)) },
      radio: /^(y|yes|true|1)$/i.test(get(ci.radio)),
      callsign: get(ci.callsign) || undefined,
      phone: get(ci.phone) || undefined,
      status: STATUSES.includes(st) ? st : "available",
    })
  })
  return { roster, problems, newDepartments: [...newDepartments], newQuals: [...newQuals] }
}

export function incidentsToCsv(incidents: Incident[], name: (id: string) => string) {
  const iso = (t?: number) => (t ? new Date(t).toISOString() : "")
  const firstOnScene = (i: Incident) => {
    const t = i.assigned.flatMap((x) => (x.onSceneAt ? [x.onSceneAt] : []))
    return t.length ? Math.min(...t) : undefined
  }
  return toCsv([
    ["id", "type", "priority", "place", "note", "reported", "first on scene", "closed", "disposition", "responders", "unfilled", "estimated relay s", "estimated dept-only s"],
    ...[...incidents].reverse().map((i) => [
      i.id,
      i.typeLabel,
      `P${i.priority}`,
      i.place,
      i.note,
      iso(i.createdAt),
      iso(firstOnScene(i)),
      iso(i.closedAt),
      i.disposition ?? "",
      i.assigned.map((x) => `${name(x.responderId)} (${x.need}, ${x.state})`).join("; "),
      i.unfilled.join("; "),
      i.estimate.relay ?? "",
      i.estimate.deptOnly ?? "",
    ]),
  ])
}
