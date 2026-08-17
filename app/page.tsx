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
type Stat = { label: string; value: string; sub: string; tone: string }

export default function Discover() {
  const { visiblePlaces, reviews, users, me, ready, isGuest } = useStore()
  const [q, setQ] = useState('')
  const [area, setArea] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>('score')
  const [view, setView] = useState<'list' | 'map'>('list')
  const [picked, setPicked] = useState<string | null>(null)

  const areas = useMemo(() => [...new Set(visiblePlaces.map((p) => p.area))].sort(), [visiblePlaces])

  const scored = useMemo(() => {
    const byPlace = new Map<string, typeof reviews>()
    for (const r of reviews) {
      const arr = byPlace.get(r.placeId) ?? []
      arr.push(r)
      byPlace.set(r.placeId, arr)
    }
    return visiblePlaces.map((p) => ({ place: p, score: scorePlace(byPlace.get(p.id) ?? [], users) }))
  }, [visiblePlaces, reviews, users])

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

  const myTier = tierFor(me.credibility)

  /* One source of truth for the numbers. The phone build pages through
     them three at a time in a swipe deck because there is no room for
     more; desktop simply shows the row. Same data, no second copy to
     drift out of step. */
  const deck: Stat[][] = [
    [
      { label: 'Venues', value: String(visiblePlaces.length), sub: `${stats.covered} reviewed`, tone: C.blue },
      { label: 'Reviews', value: String(stats.live.length), sub: 'live now', tone: C.gold },
      {
        label: 'Top score',
        value: stats.top ? stats.top.score.honestScore.toFixed(1) : '—',
        sub: stats.top?.place.name.split(' ')[0] ?? '',
        tone: C.leaf,
      },
    ],
    [
      { label: 'Audit pass', value: `${stats.passRate}%`, sub: 'auto-published', tone: C.leaf },
      { label: 'In queue', value: String(stats.held.length), sub: 'held for review', tone: C.gold },
      { label: 'Removed', value: String(stats.removed.length), sub: 'by moderators', tone: C.chili },
    ],
    [
      {
        label: 'Your tier',
        value: myTier.label.split(' ')[0],
        sub: `${myTier.weight}× weight`,
        tone: myTier.accent,
      },
      { label: 'Your pts', value: String(me.credibility), sub: `${me.verifiedReviews} reviews`, tone: C.blue },
      {
        label: 'Leader',
        value: stats.topUser ? String(stats.topUser.credibility) : '—',
        sub: stats.topUser?.username.slice(0, 9) ?? '',
        tone: C.gold,
      },
    ],
  ]
  const wideRow: Stat[] = [deck[0][0], deck[0][1], deck[0][2], deck[1][0], deck[1][1], deck[2][0]]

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

  const selected = filtered.find((f) => f.place.id === picked) ?? filtered[0]

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <main>
      {/* ---- masthead ---- */}
      <header
        className="paper-grain relative pt-7 pb-5 lg:pt-11 lg:pb-8"
        style={{ background: `linear-gradient(160deg, ${C.ink} 0%, ${C.navy} 100%)` }}
      >
        <div className="wrap relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-[#fdf9f0] lg:text-[38px]">
              {greeting}{isGuest ? '' : `, ${me.username.split('_')[0]}`}
            </h1>
            <p className="mt-2 hidden max-w-[560px] text-[14px] leading-relaxed text-[#c3d0e2] lg:block">
              Every venue below is scored by who is talking, not just how many. A trusted
              reviewer moves the number further than a new account does.
            </p>
            <span
              className="mt-2 inline-block rounded-full px-3 py-1 text-[12px] font-semibold text-[#fdf9f0] lg:mt-3"
              style={{ background: 'rgba(255,255,255,0.14)' }}
            >
              {visiblePlaces.length} venues · {stats.live.length} verified reviews
            </span>
          </div>
          <Link
            href="/profile"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-extrabold lg:hidden"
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

      {/* ---- paper-cut hero ----
           Shorter on desktop: at 480px wide it is the view, at 1200px it
           would be a billboard sitting between the user and the venues. */}
      <PaperHero className="h-[208px] lg:h-[170px]" />

      {/* ---- stats ---- */}
      <section className="-mt-3 px-4 lg:hidden">
        <SwipeDeck>{deck.map((cards, i) => <StatRow key={i} cards={cards} />)}</SwipeDeck>
      </section>

      <section className="wrap -mt-5 hidden lg:block">
        <div className="grid grid-cols-3 gap-3 min-[1400px]:grid-cols-6">
          {wideRow.map((c) => (
            <StatCard key={c.label} card={c} />
          ))}
        </div>
      </section>

      {/* ---- controls ---- */}
      <section className="wrap pt-5 lg:pt-7">
        <div className="lg:flex lg:items-center lg:gap-3">
          <div className="relative lg:max-w-[420px] lg:flex-1">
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

          <div className="mt-3 flex items-center gap-2 lg:mt-0">
            {/* The list/map switch is a phone control — desktop shows both
                at once, so there is nothing to switch between. */}
            <div className="cut flex rounded-xl p-0.5 xl:hidden" style={{ background: C.card }}>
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
              className="cut cursor-pointer rounded-xl px-2.5 py-2 text-[11px] font-semibold outline-none lg:px-3 lg:py-2.5 lg:text-[12px]"
              style={{ background: C.card, color: C.ink }}
            >
              <option value="score">Honest Score</option>
              <option value="reviews">Most reviewed</option>
              <option value="name">A–Z</option>
            </select>
            <span className="ml-auto text-[11px] font-medium lg:text-[12px]" style={{ color: C.muted }}>
              {filtered.length} shown
            </span>
          </div>
        </div>

        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1 lg:mt-4 lg:flex-wrap lg:gap-2 lg:overflow-visible">
          <Chip active={area === null} onClick={() => setArea(null)}>All areas</Chip>
          {areas.map((a) => (
            <Chip key={a} active={area === a} onClick={() => setArea(area === a ? null : a)}>
              {a}
            </Chip>
          ))}
        </div>
      </section>

      {/* ---- section rule ---- */}
      <div className="wrap mt-5 flex items-center gap-3 lg:mt-8">
        <h2 className="shrink-0 text-lg font-extrabold lg:text-2xl" style={{ color: C.ink }}>
          <span className="xl:hidden">{view === 'map' ? 'On the map' : 'Where to eat'}</span>
          <span className="hidden xl:inline">Where to eat</span>
        </h2>
        <span className="h-px flex-1" style={{ background: C.line }} />
        <svg width="26" height="10" viewBox="0 0 26 10" fill="none">
          <path d="M1 7c4-6 8 2 12-2s8 4 12 0" stroke={C.sand} strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      {/* ---- results ----
           Phone: one or the other, chosen by the toggle above.
           Desktop: the list and a sticky map together, the layout every
           other review site converged on because it works. */}
      <div className="wrap pt-3 pb-10 lg:pt-4 lg:pb-14 xl:grid xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start xl:gap-7">
        <ul className={`space-y-2.5 ${view === 'map' ? 'hidden xl:block' : ''}`}>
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
                  onMouseEnter={() => setPicked(place.id)}
                  className="lift cut relative flex items-center gap-3 overflow-hidden rounded-2xl p-3 lg:gap-4 lg:p-4"
                  style={{
                    background: C.card,
                    outline: picked === place.id ? `2px solid ${C.blueSoft}` : '2px solid transparent',
                    outlineOffset: 1,
                  }}
                >
                  <span
                    className="absolute inset-y-0 left-0 w-1.5"
                    style={{ background: scoreColor(score.honestScore) }}
                  />
                  <div className="pl-1.5">
                    <ScoreBlock score={score.honestScore} confident={score.confident} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold leading-tight lg:text-[17px]" style={{ color: C.ink }}>
                      {place.name}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] lg:text-[13px]" style={{ color: C.muted }}>
                      {place.cuisine} · {place.area}
                    </p>
                    <p className="mt-0.5 hidden truncate text-[11px] lg:block" style={{ color: '#9b8f7d' }}>
                      {place.address}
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

        <aside
          className={`${view === 'list' ? 'mt-6 hidden xl:mt-0 xl:block' : 'mt-6 xl:mt-0'} xl:sticky xl:top-6 xl:self-start`}
        >
          <VenueMap
            height={400}
            heightLg={560}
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

          {selected && (
            <Link
              key={selected.place.id}
              href={`/place/${selected.place.id}`}
              className="rise lift cut relative mt-3 flex items-center gap-3 overflow-hidden rounded-2xl p-3"
              style={{ background: C.card }}
            >
              <span
                className="absolute inset-y-0 left-0 w-1.5"
                style={{ background: scoreColor(selected.score.honestScore) }}
              />
              <div className="pl-1.5">
                <ScoreBlock score={selected.score.honestScore} confident={selected.score.confident} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold leading-tight" style={{ color: C.ink }}>
                  {selected.place.name}
                </p>
                <p className="mt-0.5 truncate text-[12px]" style={{ color: C.muted }}>
                  {selected.place.cuisine} · {selected.place.area}
                </p>
                <p className="mt-1 text-[10px]" style={{ color: C.muted }}>
                  {selected.place.lat.toFixed(4)}, {selected.place.lng.toFixed(4)}
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-bold" style={{ color: C.navy }}>
                Open →
              </span>
            </Link>
          )}

          <p className="mt-2 text-center text-[10px]" style={{ color: C.muted }}>
            <span className="xl:hidden">
              {picked ? 'Tap the card to open the venue' : 'Tap a pin to pick a venue'}
            </span>
            <span className="hidden xl:inline">
              Hover a venue to highlight it here · click a pin to pin it
            </span>
          </p>
        </aside>
      </div>
    </main>
  )
}

function StatRow({ cards }: { cards: Stat[] }) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {cards.map((c) => (
        <StatCard key={c.label} card={c} />
      ))}
    </div>
  )
}

function StatCard({ card }: { card: Stat }) {
  return (
    <div
      className="cut relative overflow-hidden rounded-2xl px-2.5 py-3 lg:px-3.5 lg:py-4"
      style={{ background: C.card }}
    >
      <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
        {card.label}
      </p>
      <p
        className="mt-1 truncate text-[26px] font-extrabold leading-none lg:text-[30px]"
        style={{ color: card.tone }}
      >
        {card.value}
      </p>
      <p className="mt-1 truncate text-[10px] lg:text-[11px]" style={{ color: C.muted }}>
        {card.sub}
      </p>
      {/* cut-paper hill in the corner */}
      <svg viewBox="0 0 60 20" className="pointer-events-none absolute -bottom-px right-0 h-4 w-14">
        <path d="M0 20c10-12 20 2 30-6s20 4 30-2v8z" fill={card.tone} opacity="0.22" />
      </svg>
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
      className="shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-transform duration-150 active:scale-95 lg:px-4 lg:py-2 lg:text-[12px]"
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
