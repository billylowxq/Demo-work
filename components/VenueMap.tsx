'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { Map as LeafletMap, Marker } from 'leaflet'
import { C } from './ui'

/* Real geotagged map, styled to the app.

   OpenStreetMap raster tiles through Leaflet — no API key, no billing
   account, no per-request meter. The stock OSM raster is a cold grey-green
   that fights the paper palette, so `.map-paper` warms the tile pane with
   a CSS filter and the markers are drawn as cut-paper pins. The filter is
   applied to the tile layer only, so the pins and labels stay true colour.

   Tiles need a network. When they cannot load — offline, or the standalone
   demo file — the component falls back to a drawn paper map rather than
   showing an empty grey box.

   Production note: tile.openstreetmap.org is fine at test volume but its
   usage policy rules out a heavy production app. Swap the URL for a paid
   or self-hosted tile source before real traffic. */

export interface MapPin {
  id: string
  name: string
  lat: number
  lng: number
  score: number
  active?: boolean
}

interface Props {
  pins: MapPin[]
  center?: [number, number]
  zoom?: number
  /** Height on phones. */
  height?: number
  /** Height from 1024px up, where the map sits in a tall sticky rail. */
  heightLg?: number
  interactive?: boolean
  onSelect?: (id: string) => void
}

const pinColor = (s: number) => (s >= 4.2 ? C.leaf : s >= 3.5 ? C.gold : s > 0 ? C.chili : '#8d8371')

function pinSvg(color: string, active: boolean) {
  const scale = active ? 1.18 : 1
  return `
    <div style="transform:scale(${scale});transform-origin:bottom center;">
      <svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="ps" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#12294d" flood-opacity="0.45"/>
          </filter>
        </defs>
        <path d="M15 39c-7-11-13-15.5-13-23A13 13 0 0 1 28 16c0 7.5-6 12-13 23z"
              fill="${color}" filter="url(#ps)"/>
        <circle cx="15" cy="15.5" r="5.2" fill="#fdf9f0"/>
      </svg>
    </div>`
}

export default function VenueMap({
  pins,
  center,
  zoom = 15,
  height = 220,
  heightLg,
  interactive = true,
  onSelect,
}: Props) {
  const host = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markers = useRef<Map<string, { marker: Marker; state: string }>>(new Map())
  const lastFit = useRef('')
  const [failed, setFailed] = useState(false)
  /* Bumped once the Leaflet instance exists. The marker effect below runs
     before the async boot resolves on first mount, so without this it
     would find no map, bail, and never be asked again. */
  const [mapEpoch, setMapEpoch] = useState(0)

  /* The caller builds `pins` inline from a filtered list, so the array is a
     new object on every keystroke in the search box. Keying the effects on
     identity tore the whole map down and rebuilt it per render — invisible
     on the phone build where the map was behind a toggle, extremely visible
     on desktop where it is always on screen. Everything below keys off a
     value signature instead, and markers are swapped in place. */
  const sig = useMemo(
    () => pins.map((p) => `${p.id}:${p.lat}:${p.lng}:${p.score}:${p.active ? 1 : 0}`).join('|'),
    [pins]
  )
  /* Which venues are on the map, ignoring which one is highlighted.
     Re-fitting the viewport every time the highlight moves would make the
     map lurch under the cursor as you run down the desktop list. */
  const geoSig = useMemo(() => pins.map((p) => `${p.id}:${p.lat}:${p.lng}`).join('|'), [pins])
  const centerSig = center ? `${center[0]},${center[1]}` : ''

  // Latest values for handlers that must not re-create the map.
  const latest = useRef({ pins, onSelect })
  latest.current = { pins, onSelect }

  /* Boot is skipped while the store is still loading and there is nothing
     to plot; this is what asks for it again once the first pin arrives. */
  const hasPins = pins.length > 0

  // ---- create the map once ----
  useEffect(() => {
    let cancelled = false
    let cleanup = () => {}

    async function boot() {
      if (!host.current || latest.current.pins.length === 0) return
      try {
        const L = (await import('leaflet')).default
        if (cancelled || !host.current) return

        const first = latest.current.pins[0]
        const focus: [number, number] = center ?? [first.lat, first.lng]

        const map = L.map(host.current, {
          center: focus,
          zoom,
          zoomControl: interactive,
          scrollWheelZoom: false,
          dragging: interactive,
          attributionControl: true,
          doubleClickZoom: interactive,
          touchZoom: interactive,
        })
        mapRef.current = map

        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        })

        // If not a single tile arrives, fall back to the drawn map.
        let loaded = false
        tiles.on('tileload', () => {
          loaded = true
        })
        tiles.on('tileerror', () => {
          if (!loaded && !cancelled) setFailed(true)
        })
        const timer = setTimeout(() => {
          if (!loaded && !cancelled) setFailed(true)
        }, 4000)

        tiles.addTo(map)
        setTimeout(() => map.invalidateSize(), 60)
        setMapEpoch((e) => e + 1)

        /* The container changes width whenever the window crosses the
           desktop breakpoint or the rail reflows. Leaflet caches the size
           it was created with, so without this the tiles sit in a stale
           box and half the map is grey. */
        const ro = new ResizeObserver(() => map.invalidateSize())
        ro.observe(host.current)

        cleanup = () => {
          clearTimeout(timer)
          ro.disconnect()
          markers.current.clear()
          lastFit.current = ''
          map.remove()
          mapRef.current = null
        }
      } catch {
        if (!cancelled) setFailed(true)
      }
    }

    boot()
    return () => {
      cancelled = true
      cleanup()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, zoom, centerSig, hasPins])

  // ---- keep markers in step with the filtered list ----
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    let cancelled = false

    async function sync() {
      const L = (await import('leaflet')).default
      if (cancelled || !mapRef.current) return

      const current = latest.current.pins
      const wanted = new Set(current.map((p) => p.id))

      // Drop anything that left the filter.
      for (const [id, entry] of markers.current) {
        if (!wanted.has(id)) {
          entry.marker.remove()
          markers.current.delete(id)
        }
      }

      for (const p of current) {
        const state = `${p.lat}:${p.lng}:${p.score}:${p.active ? 1 : 0}`
        const existing = markers.current.get(p.id)

        // Untouched pins keep their DOM node — swapping every icon on
        // every highlight change made the whole pin layer flicker.
        if (existing) {
          if (existing.state !== state) {
            existing.marker.setLatLng([p.lat, p.lng])
            existing.marker.setIcon(
              L.divIcon({
                html: pinSvg(pinColor(p.score), Boolean(p.active)),
                className: '',
                iconSize: [30, 40],
                iconAnchor: [15, 40],
                popupAnchor: [0, -36],
              })
            )
            existing.state = state
          }
          continue
        }

        const marker = L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            html: pinSvg(pinColor(p.score), Boolean(p.active)),
            className: '',
            iconSize: [30, 40],
            iconAnchor: [15, 40],
            popupAnchor: [0, -36],
          }),
        }).addTo(mapRef.current!)
        marker.bindPopup(
          `<strong style="color:${C.ink};font-size:13px">${p.name}</strong><br/>
           <span style="color:${C.muted};font-size:11px">Honest Score ${
             p.score > 0 ? p.score.toFixed(1) : '—'
           }</span>`
        )
        marker.on('click', () => latest.current.onSelect?.(p.id))
        markers.current.set(p.id, { marker, state })
      }

      // Fit only when the set of venues actually changed.
      if (current.length > 1 && !center && lastFit.current !== geoSig) {
        mapRef.current!.fitBounds(
          L.latLngBounds(current.map((p) => [p.lat, p.lng] as [number, number])),
          { padding: [34, 34] }
        )
        lastFit.current = geoSig
      }
    }

    sync()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, geoSig, centerSig, mapEpoch])

  if (failed) return <DrawnMap pins={pins} height={height} heightLg={heightLg} onSelect={onSelect} />

  return (
    <div
      className="map-paper map-shell cut overflow-hidden rounded-2xl"
      style={
        {
          background: '#efe4cd',
          '--map-h': `${height}px`,
          '--map-h-lg': `${heightLg ?? height}px`,
        } as React.CSSProperties
      }
    >
      <div ref={host} style={{ height: '100%', width: '100%' }} />
    </div>
  )
}

/* ---------------------------------------------------------------
   Offline fallback: the same pins drawn on cut paper.
---------------------------------------------------------------- */

function DrawnMap({
  pins,
  height,
  heightLg,
  onSelect,
}: {
  pins: MapPin[]
  height: number
  heightLg?: number
  onSelect?: (id: string) => void
}) {
  const w = 340
  const h = Math.max(160, height)
  if (pins.length === 0) return null

  const lats = pins.map((p) => p.lat)
  const lngs = pins.map((p) => p.lng)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const minLng = Math.min(...lngs)
  const maxLng = Math.max(...lngs)
  const spanLat = maxLat - minLat || 0.006
  const spanLng = maxLng - minLng || 0.006
  const pad = 34

  return (
    <div
      className="map-shell cut relative overflow-hidden rounded-2xl"
      style={
        {
          background: '#efe4cd',
          '--map-h': `${height}px`,
          '--map-h-lg': `${heightLg ?? height}px`,
        } as React.CSSProperties
      }
    >
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <rect width={w} height={h} fill="#efe4cd" />
        <path d={`M0 ${h * 0.3}c60-22 110 12 168-6s112-18 172 4V0H0z`} fill="#e6d8ba" />
        <path d={`M0 ${h * 0.76}c70 16 120-12 178 2s102 20 162 4V${h}H0z`} fill="#e2d3b2" />
        <path
          d={`M${w * 0.48} 0C${w * 0.44} ${h * 0.3}, ${w * 0.56} ${h * 0.5}, ${w * 0.5} ${h}`}
          fill="none"
          stroke={C.blueSoft}
          strokeWidth="8"
          opacity="0.5"
          strokeLinecap="round"
        />
        {pins.map((p) => {
          const x = pins.length === 1 ? w / 2 : pad + ((p.lng - minLng) / spanLng) * (w - pad * 2)
          const y = pins.length === 1 ? h / 2 : pad + (1 - (p.lat - minLat) / spanLat) * (h - pad * 2)
          const col = pinColor(p.score)
          return (
            <g key={p.id} onClick={() => onSelect?.(p.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
              <path
                d={`M${x} ${y} c-7-11-13-15-13-22a13 13 0 0126 0c0 7-6 11-13 22z`}
                fill={col}
                transform={`translate(0,-2)`}
              />
              <circle cx={x} cy={y - 24} r={5} fill="#fdf9f0" />
            </g>
          )
        })}
      </svg>
      <span
        className="absolute bottom-1.5 right-2 rounded-md px-1.5 py-0.5 text-[8px] font-semibold"
        style={{ background: 'rgba(253,249,240,0.85)', color: C.muted }}
      >
        offline map
      </span>
    </div>
  )
}
