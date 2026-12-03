"use client"

import type { Workspace } from "./types"
import type { Action } from "./store"

// Everything is kept in this browser: events in localStorage, uploaded venue maps in IndexedDB.
// Nothing is sent to a server.

const PREFIX = "relay-app-v1"
const INDEX = `${PREFIX}:index`
const wsKey = (id: string) => `${PREFIX}:ws:${id}`

export type Index = { ids: string[]; current: string | null }

export function readIndex(): Index {
  try {
    const raw = localStorage.getItem(INDEX)
    if (raw) return JSON.parse(raw) as Index
  } catch {}
  return { ids: [], current: null }
}

export function writeIndex(i: Index) {
  try {
    localStorage.setItem(INDEX, JSON.stringify(i))
  } catch {}
}

export function readWorkspace(id: string): Workspace | null {
  try {
    const raw = localStorage.getItem(wsKey(id))
    return raw ? (JSON.parse(raw) as Workspace) : null
  } catch {
    return null
  }
}

export function writeWorkspace(w: Workspace): boolean {
  try {
    localStorage.setItem(wsKey(w.id), JSON.stringify(w))
    return true
  } catch {
    return false
  }
}

export function removeWorkspace(id: string) {
  try {
    localStorage.removeItem(wsKey(id))
  } catch {}
}

export const workspaceStorageKey = wsKey

// Venue map images.
const DB = "relay-assets"
const STORE = "images"

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export const saveImage = (id: string, blob: Blob) => run("readwrite", (s) => s.put(blob, id))
export const loadImage = (id: string) => run<Blob | undefined>("readonly", (s) => s.get(id)).catch(() => undefined)
export const deleteImage = (id: string) => run("readwrite", (s) => s.delete(id)).catch(() => undefined)

// Messages between the console window and responder windows on the same computer.
export type SyncMessage =
  | { kind: "state"; workspace: Workspace }
  | { kind: "action"; workspaceId: string; action: Action }
  | { kind: "ping"; workspaceId: string }
  | { kind: "pong"; workspaceId: string }

export function channel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null
  return new BroadcastChannel(`${PREFIX}:sync`)
}

export function download(name: string, text: string | Blob, type = "text/plain") {
  const blob = typeof text === "string" ? new Blob([text], { type }) : text
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event"
