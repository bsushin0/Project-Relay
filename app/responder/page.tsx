import type { Metadata } from "next"
import { Suspense } from "react"
import { ResponderPhone } from "@/components/ResponderPhone"

export const metadata: Metadata = { title: "Responder | Relay" }

export default function ResponderPage() {
  return (
    <main className="phonewrap">
      <Suspense fallback={<div className="boot">Loading...</div>}>
        <ResponderPhone />
      </Suspense>
    </main>
  )
}
