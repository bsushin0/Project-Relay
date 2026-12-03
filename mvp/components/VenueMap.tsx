"use client"

import { useRef } from "react"
import type { Department, Incident, Point, Responder, Slot } from "@/mvp/lib/types"
import { PLACES, VENUE } from "@/mvp/lib/venue"

export const DEPT_COLOR: Record<Department, string> = {
  EMS: "var(--ems)",
  Security: "var(--sec)",
  "Event staff": "var(--staff)",
  Parking: "var(--park)",
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)

type Props = {
  roster: Responder[]
  incidents: Incident[]
  draft: Point | null
  slots: Slot[]
  onPick: (p: Point) => void
  highlight?: string | null
}

export function VenueMap({ roster, incidents, draft, slots, onPick, highlight }: Props) {
  const svg = useRef<SVGSVGElement>(null)

  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const el = svg.current
    const ctm = el?.getScreenCTM()
    if (!el || !ctm) return
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    onPick({
      x: Math.round(Math.min(VENUE.width, Math.max(0, pt.x))),
      y: Math.round(Math.min(VENUE.height, Math.max(0, pt.y))),
    })
  }

  const picks = slots.flatMap((s) => (s.pick ? [s.pick.responder.id] : []))

  return (
    <svg
      ref={svg}
      className="map"
      viewBox={`0 0 ${VENUE.width} ${VENUE.height}`}
      onClick={click}
      role="img"
      aria-label="Venue map. Click to place an incident."
    >
      <rect x="0" y="0" width={VENUE.width} height={VENUE.height} className="ground" />

      {/* parking lots */}
      <rect x="15" y="15" width="115" height="80" rx="6" className="lot" />
      <rect x="470" y="15" width="115" height="80" rx="6" className="lot" />
      <rect x="470" y="305" width="115" height="80" rx="6" className="lot" />
      <rect x="15" y="305" width="115" height="80" rx="6" className="lot" />

      {/* stadium */}
      <ellipse cx="300" cy="200" rx="190" ry="140" className="concourse" />
      <ellipse cx="300" cy="200" rx="160" ry="112" className="stands" />
      <ellipse cx="300" cy="200" rx="88" ry="52" className="field" />
      <line x1="300" y1="148" x2="300" y2="252" className="fieldline" />

      {PLACES.map((p) => (
        <text key={p.name} x={p.at.x} y={p.at.y - 9} className="place">
          {p.name.replace(/ \(.+\)/, "")}
        </text>
      ))}

      {/* lines from the draft incident to the people Relay would send */}
      {draft &&
        slots.map((s) =>
          s.pick ? (
            <line
              key={s.pick.responder.id}
              x1={s.pick.responder.pos.x}
              y1={s.pick.responder.pos.y}
              x2={draft.x}
              y2={draft.y}
              className="route"
            />
          ) : null,
        )}

      {incidents
        .filter((i) => i.status === "open")
        .map((i) => (
          <g key={i.id} transform={`translate(${i.at.x} ${i.at.y})`} className={highlight === i.id ? "inc hl" : "inc"}>
            <path d="M0 -11 L10 7 L-10 7 Z" />
            <text y="4">!</text>
          </g>
        ))}

      {roster.map((r) => (
        <g
          key={r.id}
          transform={`translate(${r.pos.x} ${r.pos.y})`}
          className={`dot s-${r.status}${picks.includes(r.id) ? " picked" : ""}`}
        >
          <title>{`${r.name}, ${r.dept}, ${r.post} (${r.status})`}</title>
          <circle r="9" style={{ fill: DEPT_COLOR[r.dept] }} />
          <text y="3">{initials(r.name)}</text>
        </g>
      ))}

      {draft && (
        <g transform={`translate(${draft.x} ${draft.y})`} className="draft">
          <circle r="16" className="pulse" />
          <circle r="5" />
        </g>
      )}
    </svg>
  )
}
