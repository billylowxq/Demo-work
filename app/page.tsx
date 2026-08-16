'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { scorePlace, tierFor } from '@/lib/scoring'
import { C, CardSkeleton, ScoreBlock, Stars, scoreColor } from '@/components/ui'
import PaperHero from '@/components/PaperHero'
import SwipeDeck from '@/components/SwipeDeck'
import VenueMap from '@/components/VenueMap'

type Sort = 'score' | 'reviews' | 'name'

export default function Discover() {
  const { places, reviews, users, me, ready } = useStore()
  const [q, setQ] = useState('')
  const [area, setArea] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>('score')
  const [view, setView] = useState<'list' | 'map'>('list')
  const [picked, setPicked] = useState<string | null>(null)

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

  const stats = useMemo(() => {
    const live = reviews.filter((r) => r.status === 'live')
    const held = reviews.filter((r) => r.status === 'held')
    const removed = reviews.filter((r) => r.status === 'removed')
    const judged = live.length + held.length + removed.length
    const passRate = judged ? Math.round((live.length / judged) * 100) : 0
    const covered = new Set(live.map((r) => r.placeId)).size
    const top = [...scored].sort((a, b) => b.score.honestScore - a.score.honestScore)[0]
    const topUser = Object.values(users)
      .filter((u) => u.status === 'active' && !u.isAdmin)
      .sort((a, b) => b.credibility - a.credibility)[0]
    return { live, held, removed, passRate, covered, top, topUser }
  }, [reviews, scored, users])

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

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <main>
      {/* ---- masthead ---- */}
      <header
        className="paper-grain relative px-5 pt-7 pb-5"
        style={{ background: `linear-gradient(160deg, ${C.ink} 0%, ${C.navy} 100%)` }}
      >
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-[#fdf9f0]">
              {greeting}, {me.username.split('_')[0]}
            </h1>
            <span
              className="mt-2 inline-block rounded-full px-3 py-1 text-[12px] font-semibold text-[#fdf9f0]"
              style={{ background: 'rgba(255,255,255,0.14)' }}
            >
              {places.length} venues · {stats.live.length} verified reviews
            </span>
          </div>
          <Link
            href="/profile"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-extrabold"
            style={{
              background: C.card,
              color: C.navy,
              border: `2px solid ${C.goldSoft}`,
            }}
          >
            {me.username.slice(0, 2).toUpperCase()}
          </Link>
        </div>
      </header>

      {/* ---- paper-cut hero ---- */}
      <PaperHero />

      {/* ---- swipeable stat deck ---- */}
      <section className="-mt-3 px-4">
        <SwipeDeck>
          {[
            <StatRow
              key="a"
              cards={[
                { label: 'Venues', value: String(places.length), sub: `${stats.covered} reviewed`, tone: C.blue },
                { label: 'Reviews', value: String(stats.live.length), sub: 'live now', tone: C.gold },
                { label: 'Top score', value: stats.top ? stats.top.score.honestScore.toFixed(1) : '—', sub: stats.top?.place.name.split(' ')[0] ?? '', tone: C.leaf },
              ]}
            />,
            <StatRow
              key="b"
              cards={[
                { label: 'Audit pass', value: `${stats.passRate}%`, sub: 'auto-published', tone: C.leaf },
                { label: 'In queue', value: String(stats.held.length), sub: 'held for review', tone: C.gold },
                { label: 'Removed', value: String(stats.removed.length), sub: 'by moderators', tone: C.chili },
              ]}
            />,
            <StatRow
              key="c"
              cards={[
                { label: 'Your tier', value: tierFor(me.credibility).label.split(' ')[0], sub: `${tierFor(me.credibility).weight}× weight`, tone: tierFor(me.credibility).accent },
                { label: 'Your pts', value: String(me.credibility), sub: `${me.verifiedReviews} reviews`, tone: C.blue },
                { label: 'Leader', value: stats.topUser ? String(stats.topUser.credibility) : '—', sub: stats.topUser?.username.slice(0, 9) ?? '', tone: C.gold },
              ]}
            />,
          ]}
        </SwipeDeck>
      </section>

      {/* ---- controls ---- */}
      <section className="px-5 pt-5">
        <div className="relative">
          <svg
            className="absolute left-3.5 top-1/2 -translate-y-1/2"
            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2.2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search venue, cuisine, area…"
            className="cut w-full rounded-2xl py-3 pl-10 pr-3 text-sm outline-none"
            style={{ background: C.card, color: C.ink }}
          />
        </div>

        <div className="mt-3 flex items-center gap-2">
          <div className="cut flex rounded-xl p-0.5" style={{ background: C.card }}>
            {(['list', 'map'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="rounded-lg px-3 py-1.5 text-[11px] font-bold capitalize transition-colors"
                style={{
                  background: view === v ? C.navy : 'transparent',
                  color: view === v ? C.card : C.muted,
                }}
              >
                {v}
              </button>
            ))}
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="cut rounded-xl px-2.5 py-2 text-[11px] font-semibold outline-none"
            style={{ background: C.card, color: C.ink }}
          >
            <option value="score">Honest Score</option>
            <option value="reviews">Most reviewed</option>
            <option value="name">A–Z</option>
          </select>
          <span className="ml-auto text-[11px] font-medium" style={{ color: C.muted }}>
            {filtered.length} shown
          </span>
        </div>

        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
          <Chip active={area === null} onClick={() => setArea(null)}>All areas</Chip>
          {areas.map((a) => (
            <Chip key={a} active={area === a} onClick={() => setArea(area === a ? null : a)}>
              {a}
            </Chip>
          ))}
        </div>
      </section>

      {/* ---- section rule ---- */}
      <div className="mt-5 flex items-center gap-3 px-5">
        <h2 className="shrink-0 text-lg font-extrabold" style={{ color: C.ink }}>
          {view === 'map' ? 'On the map' : 'Where to eat'}
        </h2>
        <span className="h-px flex-1" style={{ background: C.line }} />
        <svg width="26" height="10" viewBox="0 0 26 10" fill="none">
          <path d="M1 7c4-6 8 2 12-2s8 4 12 0" stroke={C.sand} strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      {view === 'map' ? (
        <div className="px-5 pt-3">
          <VenueMap
            height={400}
            onSelect={setPicked}
            pins={filtered.map((f) => ({
              id: f.place.id,
              name: f.place.name,
              lat: f.place.lat,
              lng: f.place.lng,
              score: f.score.honestScore,
              active: picked === f.place.id,
            }))}
          />

          {(() => {
            const sel = filtered.find((f) => f.place.id === picked) ?? filtered[0]
            if (!sel) return null
            return (
              <Link
                key={sel.place.id}
                href={`/place/${sel.place.id}`}
                className="rise cut relative mt-3 flex items-center gap-3 overflow-hidden rounded-2xl p-3"
                style={{ background: C.card }}
              >
                <span
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ background: scoreColor(sel.score.honestScore) }}
                />
                <div className="pl-1.5">
                  <ScoreBlock score={sel.score.honestScore} confident={sel.score.confident} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold leading-tight" style={{ color: C.ink }}>
                    {sel.place.name}
                  </p>
                  <p className="mt-0.5 truncate text-[12px]" style={{ color: C.muted }}>
                    {sel.place.cuisine} · {sel.place.area}
                  </p>
                  <p className="mt-1 text-[10px]" style={{ color: C.muted }}>
                    {sel.place.lat.toFixed(4)}, {sel.place.lng.toFixed(4)}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-bold" style={{ color: C.navy }}>
                  Open →
                </span>
              </Link>
            )
          })()}

          <p className="mt-2 text-center text-[10px]" style={{ color: C.muted }}>
            {picked ? 'Tap the card to open the venue' : 'Tap a pin to pick a venue'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5 px-5 pt-3">
          {!ready &&
            Array.from({ length: 5 }).map((_, i) => (
              <li key={`s${i}`}>
                <CardSkeleton />
              </li>
            ))}

          {ready &&
            filtered.map(({ place, score }, i) => (
              <li key={place.id} className="rise" style={{ animationDelay: `${Math.min(i, 9) * 35}ms` }}>
                <Link
                  href={`/place/${place.id}`}
                  className="cut relative flex items-center gap-3 overflow-hidden rounded-2xl p-3"
                  style={{ background: C.card }}
                >
                  <span
                    className="absolute inset-y-0 left-0 w-1.5"
                    style={{ background: scoreColor(score.honestScore) }}
                  />
                  <div className="pl-1.5">
                    <ScoreBlock score={score.honestScore} confident={score.confident} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold leading-tight" style={{ color: C.ink }}>
                      {place.name}
                    </p>
                    <p className="mt-0.5 truncate text-[12px]" style={{ color: C.muted }}>
                      {place.cuisine} · {place.area}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Stars value={score.rawAverage} size={11} />
                      <span className="text-[11px] font-medium" style={{ color: C.muted }}>
                        {score.reviewCount} review{score.reviewCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2 py-1 text-[10px] font-bold"
                    style={{ background: C.paper2, color: C.navy }}
                  >
                    {'$'.repeat(place.priceBand)}
                  </span>
                </Link>
              </li>
            ))}

          {ready && filtered.length === 0 && (
            <li
              className="rounded-2xl border-2 border-dashed p-8 text-center text-sm"
              style={{ borderColor: C.line, color: C.muted }}
            >
              Nothing matches that. Try another area or clear the search.
            </li>
          )}
        </ul>
      )}
    </main>
  )
}

function StatRow({
  cards,
}: {
  cards: { label: string; value: string; sub: string; tone: string }[]
}) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {cards.map((c) => (
        <div
          key={c.label}
          className="cut relative overflow-hidden rounded-2xl px-2.5 py-3"
          style={{ background: C.card }}
        >
          <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
            {c.label}
          </p>
          <p className="mt-1 truncate text-[26px] font-extrabold leading-none" style={{ color: c.tone }}>
            {c.value}
          </p>
          <p className="mt-1 truncate text-[10px]" style={{ color: C.muted }}>
            {c.sub}
          </p>
          {/* cut-paper hill in the corner */}
          <svg viewBox="0 0 60 20" className="pointer-events-none absolute -bottom-px right-0 h-4 w-14">
            <path d="M0 20c10-12 20 2 30-6s20 4 30-2v8z" fill={c.tone} opacity="0.22" />
          </svg>
        </div>
      ))}
    </div>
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
      className="shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-transform duration-150 active:scale-95"
      style={{
        background: active ? C.navy : C.card,
        color: active ? C.card : C.muted,
        boxShadow: active ? '0 3px 8px -2px rgba(18,41,77,0.45)' : '0 1px 0 rgba(18,41,77,0.08)',
      }}
    >
      {children}
    </button>
  )
}
