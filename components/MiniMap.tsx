'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { C, scoreColor } from './ui'

/* Dependency-free SVG map, drawn as cut paper.

   Deliberate call for the prototype: a real tile map (MapLibre + OSM)
   adds a third-party runtime dependency and a fetch-per-pan before we
   know whether anyone wants the product. This plots the same venues by
   real lat/lng, works offline, and swaps out for MapLibre later. */

interface Item {
  id: string
  name: string
  lat: number
  lng: number
  score: number
}

const PAD = 30

export default function MiniMap({ items }: { items: Item[] }) {
  const [active, setActive] = useState<Item | null>(null)

  const { pts, w, h } = useMemo(() => {
    const w = 340
    const h = 370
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
      x: PAD + ((it.lng - minLng) / spanLng) * (w - PAD * 2),
      y: PAD + (1 - (it.lat - minLat) / spanLat) * (h - PAD * 2),
    }))
    return { pts, w, h }
  }, [items])

  return (
    <div className="cut overflow-hidden rounded-2xl" style={{ background: C.card }}>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        <defs>
          <filter id="pin-shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#12294d" floodOpacity="0.3" />
          </filter>
        </defs>

        <rect width={w} height={h} fill="#efe4cd" />

        {/* layered paper landmasses */}
        <path d={`M0 ${h * 0.28}c60-24 110 14 168-6s112-20 172 4V0H0z`} fill="#e6d8ba" />
        <path d={`M0 ${h * 0.74}c70 18 120-14 178 2s102 22 162 6V${h}H0z`} fill="#e2d3b2" />

        {/* the Klang and Gombak rivers meeting — KL's namesake confluence */}
        <path
          d={`M${w * 0.46} 0C${w * 0.44} ${h * 0.22}, ${w * 0.52} ${h * 0.3}, ${w * 0.5} ${h * 0.42}`}
          fill="none"
          stroke={C.blueSoft}
          strokeWidth="7"
          opacity="0.55"
          strokeLinecap="round"
        />
        <path
          d={`M${w * 0.62} ${h * 0.06}C${w * 0.58} ${h * 0.26}, ${w * 0.52} ${h * 0.3}, ${w * 0.5} ${h * 0.42}`}
          fill="none"
          stroke={C.blueSoft}
          strokeWidth="6"
          opacity="0.5"
          strokeLinecap="round"
        />
        <path
          d={`M${w * 0.5} ${h * 0.42}C${w * 0.48} ${h * 0.66}, ${w * 0.56} ${h * 0.8}, ${w * 0.52} ${h}`}
          fill="none"
          stroke={C.blueSoft}
          strokeWidth="8"
          opacity="0.55"
          strokeLinecap="round"
        />

        {pts.map((p) => {
          const isActive = active?.id === p.id
          const col = scoreColor(p.score)
          return (
            <g key={p.id} onClick={() => setActive(isActive ? null : p)} style={{ cursor: 'pointer' }}>
              {isActive && <circle cx={p.x} cy={p.y} r={15} fill={col} opacity={0.18} />}
              {/* teardrop pin cut from paper */}
              <path
                d={`M${p.x} ${p.y} c-6-7-9-10-9-14a9 9 0 1118 0c0 4-3 7-9 14z`}
                fill={col}
                filter="url(#pin-shadow)"
                transform={isActive ? `translate(0,-3) scale(1.12) translate(${-p.x * 0.107}, ${-p.y * 0.107})` : undefined}
              />
              <circle cx={p.x} cy={p.y - 14} r={3.2} fill={C.card} />
            </g>
          )
        })}
      </svg>

      <div className="border-t p-3" style={{ borderColor: C.line }}>
        {active ? (
          <Link href={`/place/${active.id}`} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold" style={{ color: C.ink }}>
                {active.name}
              </p>
              <p className="text-[11px]" style={{ color: C.muted }}>
                {active.lat.toFixed(4)}, {active.lng.toFixed(4)}
              </p>
            </div>
            <span
              className="shrink-0 rounded-xl px-3 py-1.5 text-sm font-extrabold"
              style={{ background: scoreColor(active.score), color: C.card }}
            >
              {active.score > 0 ? active.score.toFixed(1) : '—'}
            </span>
          </Link>
        ) : (
          <p className="text-center text-xs font-medium" style={{ color: C.muted }}>
            Tap a pin to see the venue
          </p>
        )}
      </div>
    </div>
  )
}
