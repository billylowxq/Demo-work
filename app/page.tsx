'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { scorePlace } from '@/lib/scoring'
import { ScoreDial, Stars } from '@/components/ui'
import MiniMap from '@/components/MiniMap'

type Sort = 'score' | 'reviews' | 'name'

export default function Discover() {
  const { places, reviews, users } = useStore()
  const [q, setQ] = useState('')
  const [area, setArea] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>('score')
  const [view, setView] = useState<'list' | 'map'>('list')

  const areas = useMemo(() => [...new Set(places.map((p) => p.area))].sort(), [places])

  const scored = useMemo(() => {
    const byPlace = new Map<string, typeof reviews>()
    for (const r of reviews) {
      const arr = byPlace.get(r.placeId) ?? []
      arr.push(r)
      byPlace.set(r.placeId, arr)
    }
    return places.map((p) => ({ place: p, score: scorePlace(byPlace.get(p.id) ?? [], users) }))
  }, [places, reviews, users])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const out = scored.filter(({ place }) => {
      if (area && place.area !== area) return false
      if (!needle) return true
      return (
        place.name.toLowerCase().includes(needle) ||
        place.cuisine.toLowerCase().includes(needle) ||
        place.area.toLowerCase().includes(needle)
      )
    })
    return [...out].sort((a, b) => {
      if (sort === 'score') return b.score.honestScore - a.score.honestScore
      if (sort === 'reviews') return b.score.reviewCount - a.score.reviewCount
      return a.place.name.localeCompare(b.place.name)
    })
  }, [scored, q, area, sort])

  return (
    <main>
      <header className="px-5 pt-6 pb-3">
        <div className="flex items-baseline justify-between">
          <h1 className="text-2xl font-bold tracking-tight">
            The <span className="text-[#f5a524]">Honest</span> App
          </h1>
          <span className="rounded-full border border-[#332c25] px-2 py-0.5 text-[10px] font-medium text-[#a6998a]">
            KL · Food
          </span>
        </div>
        <p className="mt-1 text-sm text-[#a6998a]">
          Scores weighted by who is talking, not just how many.
        </p>
      </header>

      <div className="sticky top-0 z-30 bg-[#100e0c]/95 px-5 pb-3 pt-2 backdrop-blur">
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2"
            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a6998a" strokeWidth="2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search venue, cuisine, area…"
            className="w-full rounded-xl border border-[#332c25] bg-[#1a1714] py-2.5 pl-9 pr-3 text-sm outline-none placeholder:text-[#6f6459] focus:border-[#f5a524]/60"
          />
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <div className="flex rounded-lg border border-[#332c25] p-0.5">
            {(['list', 'map'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors"
                style={{
                  background: view === v ? '#f5a524' : 'transparent',
                  color: view === v ? '#100e0c' : '#a6998a',
                }}
              >
                {v}
              </button>
            ))}
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="rounded-lg border border-[#332c25] bg-[#1a1714] px-2 py-1.5 text-[11px] text-[#f5efe6] outline-none"
          >
            <option value="score">Honest Score</option>
            <option value="reviews">Most reviewed</option>
            <option value="name">A–Z</option>
          </select>
          <span className="ml-auto text-[11px] text-[#a6998a]">{filtered.length} venues</span>
        </div>

        <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto">
          <Chip active={area === null} onClick={() => setArea(null)}>All areas</Chip>
          {areas.map((a) => (
            <Chip key={a} active={area === a} onClick={() => setArea(area === a ? null : a)}>
              {a}
            </Chip>
          ))}
        </div>
      </div>

      {view === 'map' ? (
        <div className="px-5 pt-1">
          <MiniMap
            items={filtered.map((f) => ({
              id: f.place.id,
              name: f.place.name,
              lat: f.place.lat,
              lng: f.place.lng,
              score: f.score.honestScore,
            }))}
          />
        </div>
      ) : (
        <ul className="space-y-2 px-5 pt-1">
          {filtered.map(({ place, score }, i) => (
            <li key={place.id} className="slide-up" style={{ animationDelay: `${Math.min(i, 8) * 22}ms` }}>
              <Link
                href={`/place/${place.id}`}
                className="flex items-center gap-3 rounded-2xl border border-[#332c25] bg-[#1a1714] p-3 transition-colors active:bg-[#241f1a]"
              >
                <ScoreDial score={score.honestScore} confident={score.confident} size={62} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold leading-tight">{place.name}</p>
                  <p className="mt-0.5 truncate text-xs text-[#a6998a]">
                    {place.cuisine} · {place.area} · {'$'.repeat(place.priceBand)}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Stars value={score.rawAverage} size={11} />
                    <span className="text-[11px] text-[#a6998a]">
                      {score.reviewCount} review{score.reviewCount === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6f6459" strokeWidth="2" strokeLinecap="round">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="rounded-2xl border border-dashed border-[#332c25] p-8 text-center text-sm text-[#a6998a]">
              Nothing matches that. Try a different area or clear the search.
            </li>
          )}
        </ul>
      )}
    </main>
  )
}

function Chip({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors"
      style={{
        borderColor: active ? '#f5a524' : '#332c25',
        background: active ? '#f5a52422' : 'transparent',
        color: active ? '#f5a524' : '#a6998a',
      }}
    >
      {children}
    </button>
  )
}
