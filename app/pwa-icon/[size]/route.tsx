import { ImageResponse } from "next/og"

export const dynamic = "force-static"

const SIZES = ["192", "512"]

export function generateStaticParams() {
  return SIZES.map((size) => ({ size }))
}

// PNG icons for installing Relay as a desktop app. Drawn full-bleed so they also work as maskable icons.
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params
  const n = SIZES.includes(size) ? Number(size) : 192
  return new ImageResponse(
    (
      <div style={{ width: n, height: n, background: "#e5484d", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width={n * 0.6} height={n * 0.6} viewBox="0 0 32 32">
          <path d="M7 16h17M17 9l7 7-7 7" stroke="#fff" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { width: n, height: n },
  )
}
