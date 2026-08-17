'use client'

import Link from 'next/link'
import { use, useMemo } from 'react'
import { useStore } from '@/lib/store'
import { rankReviews, scorePlace, GLOBAL_MEAN, PRIOR_STRENGTH } from '@/lib/scoring'
import { C, ScoreBlock } from '@/components/ui'
import ReviewCard from '@/components/ReviewCard'
import VenueMap from '@/components/VenueMap'

export default function PlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { places, reviewsFor, users, me, isGuest, requireAccount } = useStore()
  const place = places.find((p) => p.id === id)

  const all = reviewsFor(id)
  const live = useMemo(() => rankReviews(all.filter((r) => r.status === 'live'), users), [all, users])
  const score = useMemo(() => scorePlace(all, users), [all, users])
  const alreadyReviewed = all.some((r) => r.authorId === me.id && r.status !== 'rejected')

  if (!place) {
    return (
      <main className="p-6">
        <p className="text-sm" style={{ color: C.muted }}>Venue not found.</p>
        <Link href="/" className="mt-3 inline-block text-sm font-bold" style={{ color: C.navy }}>
          ← Back to discover
        </Link>
      </main>
    )
  }

  return (
    <main>
      <header
        className="paper-grain relative pt-6 pb-8 lg:pt-9 lg:pb-12"
        style={{ background: `linear-gradient(160deg, ${C.ink} 0%, ${C.navy} 100%)` }}
      >
        <div className="wrap relative">
          <Link href="/" className="relative inline-flex items-center gap-1 text-xs font-semibold text-[#cfd9e6]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            Discover
          </Link>

          <div className="relative mt-3 flex items-start gap-3.5 lg:mt-5 lg:gap-6">
            <ScoreBlock score={score.honestScore} confident={score.confident} size="lg" />
            <div className="min-w-0 flex-1 pt-1">
              <h1 className="text-xl font-extrabold leading-tight text-[#fdf9f0] lg:text-[34px]">
                {place.name}
              </h1>
              <p className="mt-1 text-[12px] text-[#cfd9e6] lg:mt-2 lg:text-[15px]">
                {place.cuisine} · {place.area} · {'$'.repeat(place.priceBand)}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-[#9fb0c6] lg:text-[13px]">{place.address}</p>
            </div>
          </div>
        </div>

        <svg viewBox="0 0 390 16" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[-1px] h-4 w-full lg:h-6">
          <path d="M0 10c40-9 74 6 116 1s70-11 108-5 88 12 130 6 36-4 36-4v10H0z" fill={C.paper} />
        </svg>
      </header>

      {/* Rail carries everything about the score and the visit; the wide
          column is for the reviews, which is what people came to read.
          Below 1024px this collapses back to the original single order. */}
      <div className="wrap pt-4 pb-10 lg:pt-8 lg:pb-16 xl:grid xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start xl:gap-9">
        <aside className="xl:col-start-2 xl:row-start-1">
          {/* Showing the inputs behind the score is the point. Hiding them is
              how a review site gets accused of manipulation. */}
          <div className="grid grid-cols-3 gap-2.5">
            <Stat label="Honest" value={score.honestScore > 0 ? score.honestScore.toFixed(1) : '—'} tone={C.navy} />
            <Stat label="Raw avg" value={score.rawAverage > 0 ? score.rawAverage.toFixed(1) : '—'} tone={C.gold} />
            <Stat label="Reviews" value={String(score.reviewCount)} tone={C.blue} />
          </div>

          <details className="cut mt-3 rounded-2xl p-3.5" style={{ background: C.card }}>
            <summary className="cursor-pointer text-[12px] font-bold" style={{ color: C.navy }}>
              Why is the Honest Score different from the average?
            </summary>
            <p className="mt-2 text-[12px] leading-relaxed" style={{ color: C.muted }}>
              The raw average treats every reviewer identically. The Honest Score weights each rating by
              the reviewer&apos;s credibility, then pulls the result toward the site-wide mean of{' '}
              {GLOBAL_MEAN} until there is enough weighted evidence to trust it — a prior of{' '}
              {PRIOR_STRENGTH} reviews. This venue carries{' '}
              <strong style={{ color: C.ink }}>{score.weightedVolume}</strong> of weighted evidence, so
              the score is {score.confident ? 'settled' : 'still provisional'}.
            </p>
          </details>

          {alreadyReviewed ? (
            <div
              className="mt-3 rounded-2xl border-2 border-dashed px-4 py-3 text-center text-xs font-medium"
              style={{ borderColor: C.line, color: C.muted }}
            >
              You have already reviewed this venue. One review per person, per place.
            </div>
          ) : (
            <Link
              href={`/write/${place.id}`}
              onClick={(e) => {
                // Guests get the button, not a greyed-out stub: the reason
                // to make an account lands better at the moment it is wanted.
                if (isGuest) {
                  e.preventDefault()
                  requireAccount('write a review')
                }
              }}
              className="lift cut-lift mt-3 flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold transition-transform duration-150 active:scale-[0.98]"
              style={{ background: C.gold, color: '#fffdf8' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
              </svg>
              Write a review
            </Link>
          )}

          {/* ---- geotag ---- */}
          <div className="mt-6 flex items-center gap-3">
            <h2 className="shrink-0 text-lg font-extrabold" style={{ color: C.ink }}>Where it is</h2>
            <span className="h-px flex-1" style={{ background: C.line }} />
            <span className="text-[10px] font-semibold" style={{ color: C.muted }}>
              {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
            </span>
          </div>

          <div className="pt-3">
            <VenueMap
              pins={[{ id: place.id, name: place.name, lat: place.lat, lng: place.lng, score: score.honestScore, active: true }]}
              center={[place.lat, place.lng]}
              zoom={16}
              height={210}
              heightLg={300}
            />

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
                target="_blank"
                rel="noreferrer"
                className="lift cut rounded-2xl py-3 text-center text-[12px] font-extrabold"
                style={{ background: C.card, color: C.navy }}
              >
                Google Maps ↗
              </a>
              <a
                href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=17/${place.lat}/${place.lng}`}
                target="_blank"
                rel="noreferrer"
                className="lift cut rounded-2xl py-3 text-center text-[12px] font-extrabold"
                style={{ background: C.card, color: C.navy }}
              >
                OpenStreetMap ↗
              </a>
            </div>
          </div>
        </aside>

        <section className="xl:col-start-1 xl:row-start-1">
          <div className="mt-6 flex items-center gap-3 xl:mt-0">
            <h2 className="shrink-0 text-lg font-extrabold lg:text-2xl" style={{ color: C.ink }}>Reviews</h2>
            <span className="h-px flex-1" style={{ background: C.line }} />
            <span className="text-[10px] font-semibold" style={{ color: C.muted }}>by usefulness</span>
          </div>

          <div className="space-y-2.5 pt-3">
            {live.map((r, i) => (
              <div key={r.id} className="rise" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <ReviewCard review={r} />
              </div>
            ))}
            {live.length === 0 && (
              <div
                className="rounded-2xl border-2 border-dashed p-8 text-center"
                style={{ borderColor: C.line }}
              >
                <p className="text-sm font-semibold" style={{ color: C.ink }}>No reviews yet.</p>
                <p className="mt-1 text-xs" style={{ color: C.muted }}>
                  First review on a venue earns a +5 bonus.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="cut relative overflow-hidden rounded-2xl px-2 py-2.5 text-center" style={{ background: C.card }}>
      <p className="text-lg font-extrabold leading-none lg:text-2xl" style={{ color: tone }}>{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>{label}</p>
      <svg viewBox="0 0 60 16" className="pointer-events-none absolute -bottom-px right-0 h-3 w-12">
        <path d="M0 16c10-10 20 2 30-5s20 3 30-1v6z" fill={tone} opacity="0.2" />
      </svg>
    </div>
  )
}
