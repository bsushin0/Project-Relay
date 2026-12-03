"use client"

import { useRef } from "react"
import type { Department, Incident, Point, Responder, Slot, Venue } from "@/lib/types"

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

export const colorFor = (departments: Department[], dept: string) => departments.find((d) => d.name === dept)?.color ?? "#888"

type Props = {
  venue: Venue
  imageUrl: string | null
  departments: Department[]
  roster?: Responder[]
  incidents?: Incident[]
  draft?: Point | null
  slots?: Slot[]
  selected?: string | null
  onPick?: (p: Point) => void
  onSelectIncident?: (id: string) => void
  label?: string
}

// The built-in demo stadium, drawn for a 600 x 400 meter venue and scaled to fit any other size.
function Stadium({ w, h }: { w: number; h: number }) {
  return (
    <g transform={`scale(${w / 600} ${h / 400})`}>
      <rect x="15" y="15" width="115" height="80" rx="6" className="lot" />
      <rect x="470" y="15" width="115" height="80" rx="6" className="lot" />
      <rect x="470" y="305" width="115" height="80" rx="6" className="lot" />
      <rect x="15" y="305" width="115" height="80" rx="6" className="lot" />
      <ellipse cx="300" cy="200" rx="190" ry="140" className="concourse" />
      <ellipse cx="300" cy="200" rx="160" ry="112" className="stands" />
      <ellipse cx="300" cy="200" rx="88" ry="52" className="field" />
      <line x1="300" y1="148" x2="300" y2="252" className="fieldline" />
    </g>
  )
}

export function VenueMap({ venue, imageUrl, departments, roster = [], incidents = [], draft = null, slots = [], selected, onPick, onSelectIncident, label }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const { width: W, height: H } = venue
  // Marker sizes follow the map size so a 2 km festival site and a 300 m arena both read well.
  const u = Math.max(W, H) / 600

  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onPick) return
    const el = svg.current
    const ctm = el?.getScreenCTM()
    if (!el || !ctm) return
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    onPick({ x: Math.round(Math.min(W, Math.max(0, pt.x))), y: Math.round(Math.min(H, Math.max(0, pt.y))) })
  }

  const picks = new Set(slots.flatMap((s) => (s.pick ? [s.pick.responder.id] : [])))

  return (
    <svg
      ref={svg}
      className={onPick ? "vmap pick" : "vmap"}
      viewBox={`0 0 ${W} ${H}`}
      onClick={click}
      role="img"
      aria-label={label ?? `Map of ${venue.name}`}
    >
      <rect x="0" y="0" width={W} height={H} className="ground" />
      {venue.background === "stadium" && <Stadium w={W} h={H} />}
      {venue.background === "image" && imageUrl && <image href={imageUrl} x="0" y="0" width={W} height={H} preserveAspectRatio="none" />}
      {venue.background === "blank" && (
        <g className="grid">
          {Array.from({ length: Math.floor(W / 50) }, (_, i) => <line key={`x${i}`} x1={(i + 1) * 50} y1={0} x2={(i + 1) * 50} y2={H} />)}
          {Array.from({ length: Math.floor(H / 50) }, (_, i) => <line key={`y${i}`} x1={0} y1={(i + 1) * 50} x2={W} y2={(i + 1) * 50} />)}
        </g>
      )}

      {venue.places.map((p) => (
        <g key={p.id} transform={`translate(${p.at.x} ${p.at.y})`} className="place">
          <circle r={2 * u} />
          <text y={-6 * u} style={{ fontSize: 9 * u }}>{p.name.replace(/ \(.+\)/, "")}</text>
        </g>
      ))}

      {draft &&
        slots.map((s) =>
          s.pick ? <line key={s.pick.responder.id} x1={s.pick.responder.pos.x} y1={s.pick.responder.pos.y} x2={draft.x} y2={draft.y} className="route" style={{ strokeWidth: 2 * u }} /> : null,
        )}

      {incidents
        .filter((i) => i.status === "open")
        .map((i) => (
          <g
            key={i.id}
            transform={`translate(${i.at.x} ${i.at.y}) scale(${u})`}
            className={`inc p${i.priority}${selected === i.id ? " hl" : ""}`}
            onClick={(e) => {
              if (!onSelectIncident) return
              e.stopPropagation()
              onSelectIncident(i.id)
            }}
          >
            <title>{`${i.id} ${i.typeLabel}, ${i.place}`}</title>
            <path d="M0 -12 L11 8 L-11 8 Z" />
            <text y="5">!</text>
          </g>
        ))}

      {roster.map((r) => (
        <g key={r.id} transform={`translate(${r.pos.x} ${r.pos.y}) scale(${u})`} className={`dot s-${r.status}${picks.has(r.id) ? " picked" : ""}`}>
          <title>{`${r.name}${r.callsign ? ` (${r.callsign})` : ""}, ${r.dept}, ${r.post || "no post"} (${r.status})`}</title>
          <circle r="9" style={{ fill: colorFor(departments, r.dept) }} />
          <text y="3">{initials(r.name)}</text>
          {!r.radio && <circle r="3" cx="7" cy="-7" className="noradio" />}
        </g>
      ))}

      {draft && (
        <g transform={`translate(${draft.x} ${draft.y}) scale(${u})`} className="draft">
          <circle r="16" className="pulse" />
          <circle r="5" />
        </g>
      )}
    </svg>
  )
}

export function Legend({ departments }: { departments: Department[] }) {
  return (
    <ul className="legend">
      {departments.map((d) => (
        <li key={d.name}>
          <i style={{ background: d.color }} /> {d.name}
        </li>
      ))}
      <li><i className="ring" /> On a call</li>
      <li><i className="faded" /> Break or off</li>
      <li><i className="tiny" /> No radio, gets calls in the app</li>
    </ul>
  )
}
