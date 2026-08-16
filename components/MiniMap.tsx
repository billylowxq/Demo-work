'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

/* A dependency-free SVG map.

   Deliberate call for the prototype: a real tile map (MapLibre + OSM)
   adds a third-party runtime dependency and a fetch-per-pan before we
   know whether anyone wants the product. This plots the same venues by
   real lat/lng on a stylised canvas, works offline, and swaps out for
   MapLibre later without touching anything else. */

interface Item {
  id: string
  name: string
  lat: number
  lng: number
  score: number
}

const PAD = 26

export default function MiniMap({ items }: { items: Item[] }) {
  const [active, setActive] = useState<Item | null>(null)

  const { pts, w, h } = useMemo(() => {
    const w = 340
    const h = 380
    if (items.length === 0) return { pts: [], w, h }

    const lats = items.map((i) => i.lat)
    const lngs = items.map((i) => i.lng)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLng = Math.min(...lngs)
    const maxLng = Math.max(...lngs)
    const spanLat = maxLat - minLat || 0.01
    const spanLng = maxLng - minLng || 0.01

    const pts = items.map((it) => ({
      ...it,
      // y inverted: north at the top
      x: PAD + ((it.lng - minLng) / spanLng) * (w - PAD * 2),
      y: PAD + (1 - (it.lat - minLat) / spanLat) * (h - PAD * 2),
    }))
    return { pts, w, h }
  }, [items])

  const colorFor = (s: number) => (s >= 4.2 ? '#34d399' : s >= 3.5 ? '#f5a524' : s > 0 ? '#ef4444' : '#6f6459')

  return (
    <div className="overflow-hidden rounded-2xl border border-[#332c25] bg-[#16130f]">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        <defs>
          <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M28 0H0V28" fill="none" stroke="#241f1a" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={w} height={h} fill="#16130f" />
        <rect width={w} height={h} fill="url(#grid)" />

        {/* Suggestion of the Klang river forks, purely decorative orientation. */}
        <path
          d={`M ${w * 0.52} 0 C ${w * 0.46} ${h * 0.3}, ${w * 0.58} ${h * 0.45}, ${w * 0.5} ${h}`}
          fill="none"
          stroke="#1f2f38"
          strokeWidth="6"
          opacity="0.7"
        />

        {pts.map((p) => {
          const isActive = active?.id === p.id
          return (
            <g
              key={p.id}
              onClick={() => setActive(isActive ? null : p)}
              style={{ cursor: 'pointer' }}
            >
              <circle cx={p.x} cy={p.y} r={isActive ? 13 : 9} fill={colorFor(p.score)} opacity={0.18} />
              <circle
                cx={p.x}
                cy={p.y}
                r={isActive ? 6.5 : 4.5}
                fill={colorFor(p.score)}
                stroke="#100e0c"
                strokeWidth="1.5"
              />
            </g>
          )
        })}
      </svg>

      <div className="border-t border-[#332c25] p-3">
        {active ? (
          <Link href={`/place/${active.id}`} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{active.name}</p>
              <p className="text-[11px] text-[#a6998a]">
                {active.lat.toFixed(4)}, {active.lng.toFixed(4)}
              </p>
            </div>
            <span
              className="shrink-0 rounded-lg px-2.5 py-1 text-sm font-bold"
              style={{ background: `${colorFor(active.score)}22`, color: colorFor(active.score) }}
            >
              {active.score > 0 ? active.score.toFixed(1) : '—'}
            </span>
          </Link>
        ) : (
          <p className="text-center text-xs text-[#a6998a]">Tap a pin to see the venue</p>
        )}
      </div>
    </div>
  )
}
