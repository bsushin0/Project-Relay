"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { channel, deleteImage, readIndex, readWorkspace, removeWorkspace, writeIndex, writeWorkspace, type Index, type SyncMessage } from "@/lib/persist"
import { sampleWorkspace } from "@/lib/seed"
import { reducer, type Action } from "@/lib/store"
import type { Workspace } from "@/lib/types"

export type Summary = { id: string; name: string; date: string; sample?: boolean }

// Holds every event saved in this browser and the one that's open. The console window is the one
// that writes; responder windows send their actions here over a BroadcastChannel.
export function useWorkspaces() {
  const [index, setIndex] = useState<Index>({ ids: [], current: null })
  const [list, setList] = useState<Summary[]>([])
  const [ws, setWs] = useState<Workspace | null>(null)
  const [saveError, setSaveError] = useState(false)
  const [ready, setReady] = useState(false)
  const bc = useRef<BroadcastChannel | null>(null)
  const wsRef = useRef<Workspace | null>(null)
  wsRef.current = ws

  const refreshList = useCallback((ids: string[]) => {
    setList(
      ids.flatMap((id) => {
        const w = readWorkspace(id)
        return w ? [{ id: w.id, name: w.name, date: w.date, sample: w.sample }] : []
      }),
    )
  }, [])

  useEffect(() => {
    let idx = readIndex()
    let current = idx.current ? readWorkspace(idx.current) : null
    if (!current) {
      current = idx.ids.map(readWorkspace).find(Boolean) ?? null
      if (!current) {
        // First visit: start with the sample event so there's something to try.
        current = sampleWorkspace()
        writeWorkspace(current)
        idx = { ids: [current.id, ...idx.ids], current: current.id }
      }
      idx = { ...idx, current: current.id }
      writeIndex(idx)
    }
    setIndex(idx)
    setWs(current)
    refreshList(idx.ids)
    setReady(true)
  }, [refreshList])

  const dispatch = useCallback((a: Action) => setWs((w) => (w ? reducer(w, a) : w)), [])

  // Save on every change and tell responder windows.
  useEffect(() => {
    if (!ws) return
    setSaveError(!writeWorkspace(ws))
    bc.current?.postMessage({ kind: "state", workspace: ws } satisfies SyncMessage)
    setList((l) => l.map((s) => (s.id === ws.id ? { ...s, name: ws.name, date: ws.date } : s)))
  }, [ws])

  useEffect(() => {
    const c = channel()
    bc.current = c
    if (!c) return
    c.onmessage = (e: MessageEvent<SyncMessage>) => {
      const m = e.data
      const cur = wsRef.current
      if (!cur) return
      if (m.kind === "ping" && m.workspaceId === cur.id) {
        c.postMessage({ kind: "pong", workspaceId: cur.id } satisfies SyncMessage)
        c.postMessage({ kind: "state", workspace: cur } satisfies SyncMessage)
      }
      // Only responder moves come in from other windows.
      if (m.kind === "action" && m.workspaceId === cur.id && m.action.type === "respond") dispatch({ ...m.action, via: "app" })
    }
    return () => c.close()
  }, [dispatch])

  const open = useCallback(
    (id: string) => {
      const w = readWorkspace(id)
      if (!w) return
      const idx = { ...readIndex(), current: id }
      writeIndex(idx)
      setIndex(idx)
      setWs(w)
    },
    [],
  )

  const add = useCallback(
    (w: Workspace) => {
      if (!writeWorkspace(w)) {
        setSaveError(true)
        return
      }
      const idx = { ids: [w.id, ...readIndex().ids.filter((x) => x !== w.id)], current: w.id }
      writeIndex(idx)
      setIndex(idx)
      setWs(w)
      refreshList(idx.ids)
    },
    [refreshList],
  )

  const remove = useCallback(
    (id: string) => {
      const w = readWorkspace(id)
      if (w?.venue.imageId) deleteImage(w.venue.imageId)
      removeWorkspace(id)
      const ids = readIndex().ids.filter((x) => x !== id)
      let next = ids.map(readWorkspace).find(Boolean) ?? null
      if (!next) {
        next = sampleWorkspace()
        writeWorkspace(next)
        ids.unshift(next.id)
      }
      const idx = { ids, current: next.id }
      writeIndex(idx)
      setIndex(idx)
      setWs(next)
      refreshList(ids)
    },
    [refreshList],
  )

  return { ready, ws, list, index, dispatch, open, add, remove, saveError, replace: setWs }
}
