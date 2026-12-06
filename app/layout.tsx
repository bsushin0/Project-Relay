import type { Metadata, Viewport } from "next"
import { InstallHelper } from "@/components/InstallHelper"
import "./globals.css"

export const metadata: Metadata = {
  title: "Relay | Send the nearest qualified responder",
  description:
    "A dispatch console for big events that sends each incident to the nearest qualified responder on duty, whatever department they work for.",
  authors: [{ name: "Sushin Bandha", url: "https://www.sushinbandha.com" }],
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Relay", statusBarStyle: "default" },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#e5484d" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <InstallHelper />
      </body>
    </html>
  )
}
