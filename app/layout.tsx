import type { Metadata, Viewport } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Relay | Send the nearest qualified responder",
  description:
    "An MVP that routes each incident at a big event to the nearest qualified responder on duty, whatever department they work for.",
  authors: [{ name: "Sushin Bandha", url: "https://www.sushinbandha.com" }],
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
