"use client"

import { useRef, useState } from "react"
import { deleteImage, saveImage } from "@/lib/persist"
import { uid } from "@/lib/seed"
import type { Action } from "@/lib/store"
import type { Workspace } from "@/lib/types"
import { VenueMap } from "./Map"

type Props = { ws: Workspace; dispatch: (a: Action) => void; imageUrl: string | null }

const MAX_IMAGE = 8 * 1024 * 1024

export function VenueView({ ws, dispatch, imageUrl }: Props) {
  const v = ws.venue
  const [error, setError] = useState<string | null>(null)
  const [last, setLast] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)

  const upload = async (f: File) => {
    setError(null)
    if (!f.type.startsWith("image/")) return setError("That isn't an image. Use a PNG, JPG or SVG of the site map.")
    if (f.size > MAX_IMAGE) return setError("That image is over 8 MB. Export a smaller copy and try again.")
    const id = uid("img")
    try {
      await saveImage(id, f)
    } catch {
      return setError("This browser wouldn't store the image.")
    }
    // Keep the width in meters and match the height to the picture's shape.
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      const height = Math.max(50, Math.round((v.width * img.naturalHeight) / Math.max(1, img.naturalWidth)))
      if (v.imageId) deleteImage(v.imageId)
      dispatch({ type: "setVenue", patch: { background: "image", imageId: id, height } })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      setError("I couldn't read that image.")
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  const outside = ws.roster.filter((r) => r.pos.x > v.width || r.pos.y > v.height).length + v.places.filter((p) => p.at.x > v.width || p.at.y > v.height).length

  return (
    <div className="screen venue">
      <div className="console2">
        <section className="mapcard">
          <VenueMap
            venue={v}
            imageUrl={imageUrl}
            departments={ws.departments}
            roster={ws.roster}
            onPick={(at) => {
              const id = uid("pl")
              dispatch({ type: "savePlace", place: { id, name: `Place ${v.places.length + 1}`, at } })
              setLast(id)
            }}
            label="Venue map. Click to add a named place."
          />
          <p className="keys">Click the map to add a named place. Places show up in the Where list on Dispatch and as posts on the Roster screen.</p>
        </section>

        <section className="side pane">
          <label className="field">
            <span>Venue name</span>
            <input value={v.name} onChange={(e) => dispatch({ type: "setVenue", patch: { name: e.target.value } })} />
          </label>

          <div className="field">
            <span>Map</span>
            <div className="types">
              <button className={v.background === "stadium" ? "chip on" : "chip"} onClick={() => dispatch({ type: "setVenue", patch: { background: "stadium" } })}>Demo stadium</button>
              <button className={v.background === "blank" ? "chip on" : "chip"} onClick={() => dispatch({ type: "setVenue", patch: { background: "blank" } })}>Blank grid</button>
              <button className={v.background === "image" ? "chip on" : "chip"} onClick={() => (v.imageId ? dispatch({ type: "setVenue", patch: { background: "image" } }) : file.current?.click())}>
                My site map
              </button>
            </div>
            <button className="ghost" onClick={() => file.current?.click()}>{v.imageId ? "Replace site map image" : "Upload a site map image"}</button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ""
                if (f) upload(f)
              }}
            />
            {error && <p className="flag">{error}</p>}
          </div>

          <div className="row">
            <label className="field">
              <span>Width (m)</span>
              <input type="number" min={50} max={20000} value={v.width} onChange={(e) => dispatch({ type: "setVenue", patch: { width: Math.max(50, Number(e.target.value) || 50) } })} />
            </label>
            <label className="field">
              <span>Height (m)</span>
              <input type="number" min={50} max={20000} value={v.height} onChange={(e) => dispatch({ type: "setVenue", patch: { height: Math.max(50, Number(e.target.value) || 50) } })} />
            </label>
          </div>
          <p className="meta">Distances and walking times come from these numbers, so set the width to the real distance across the map.</p>
          {outside > 0 && <p className="flag">{outside} people or places sit outside the map. Move them or make the map bigger.</p>}

          <div className="field">
            <span>Places ({v.places.length})</span>
            {v.places.length === 0 && <p className="hint">None yet. Click the map to add gates, sections, aid stations and lots.</p>}
            <ul className="placelist">
              {v.places.map((p) => (
                <li key={p.id}>
                  <input
                    value={p.name}
                    autoFocus={p.id === last}
                    onFocus={(e) => p.id === last && e.target.select()}
                    onChange={(e) => dispatch({ type: "savePlace", place: { ...p, name: e.target.value } })}
                    aria-label="Place name"
                  />
                  <span className="meta">
                    {Math.round(p.at.x)}, {Math.round(p.at.y)}
                  </span>
                  <button className="link danger" onClick={() => dispatch({ type: "deletePlace", placeId: p.id })}>Delete</button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  )
}
