'use client'

import Link from 'next/link'
import { use, useMemo } from 'react'
import { useStore } from '@/lib/store'
import { rankReviews, scorePlace, GLOBAL_MEAN, PRIOR_STRENGTH } from '@/lib/scoring'
import { ScoreDial, Stars } from '@/components/ui'
import ReviewCard from '@/components/ReviewCard'

export default function PlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { places, reviewsFor, users, me } = useStore()
  const place = places.find((p) => p.id === id)

  const all = reviewsFor(id)
  const live = useMemo(() => rankReviews(all.filter((r) => r.status === 'live'), users), [all, users])
  const score = useMemo(() => scorePlace(all, users), [all, users])
  const alreadyReviewed = all.some((r) => r.authorId === me.id && r.status !== 'rejected')

  if (!place) {
    return (
      <main className="p-6">
        <p className="text-sm text-[#a6998a]">Venue not found.</p>
        <Link href="/" className="mt-3 inline-block text-sm text-[#f5a524]">← Back to discover</Link>
      </main>
    )
  }

  return (
    <main>
      <div className="px-5 pt-5">
        <Link href="/" className="inline-flex items-center gap-1 text-xs text-[#a6998a]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          Discover
        </Link>

        <div className="mt-3 flex items-start gap-3.5">
          <ScoreDial score={score.honestScore} confident={score.confident} size={82} />
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold leading-tight">{place.name}</h1>
            <p className="mt-1 text-xs text-[#a6998a]">
              {place.cuisine} · {place.area} · {'$'.repeat(place.priceBand)}
            </p>
            <p className="mt-1 text-[11px] leading-snug text-[#6f6459]">{place.address}</p>
          </div>
        </div>

        {/* Showing the inputs behind the score is the point. Hiding them
            is how a review site gets accused of manipulation. */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <Stat label="Honest Score" value={score.honestScore > 0 ? score.honestScore.toFixed(1) : '—'} accent />
          <Stat label="Raw average" value={score.rawAverage > 0 ? score.rawAverage.toFixed(1) : '—'} />
          <Stat label="Reviews" value={String(score.reviewCount)} />
        </div>

        <details className="mt-2.5 rounded-xl border border-[#332c25] bg-[#16130f] p-3">
          <summary className="cursor-pointer text-[11px] font-medium text-[#a6998a]">
            Why is the Honest Score different from the average?
          </summary>
          <p className="mt-2 text-[11px] leading-relaxed text-[#a6998a]">
            The raw average treats every reviewer identically. The Honest Score weights each rating by
            the reviewer&apos;s credibility, then pulls the result toward the site-wide mean of{' '}
            {GLOBAL_MEAN} until there is enough weighted evidence to trust it — a prior of{' '}
            {PRIOR_STRENGTH} reviews. This venue currently carries{' '}
            <strong className="text-[#f5efe6]">{score.weightedVolume}</strong> of weighted evidence, so
            the score is {score.confident ? 'settled' : 'still provisional'}.
          </p>
        </details>

        {alreadyReviewed ? (
          <div className="mt-3 rounded-xl border border-[#332c25] bg-[#16130f] px-4 py-3 text-center text-xs text-[#a6998a]">
            You have already reviewed this venue. One review per person, per place.
          </div>
        ) : (
          <Link
            href={`/write/${place.id}`}
            className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-[#f5a524] py-3 text-sm font-bold text-[#100e0c] active:brightness-90"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
            </svg>
            Write a review
          </Link>
        )}
      </div>

      <section className="mt-6 px-5">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 className="text-sm font-bold">Reviews</h2>
          <span className="text-[11px] text-[#a6998a]">ranked by usefulness</span>
        </div>
        <div className="space-y-2.5">
          {live.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
          {live.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#332c25] p-8 text-center">
              <p className="text-sm text-[#a6998a]">No reviews yet.</p>
              <p className="mt-1 text-xs text-[#6f6459]">
                First review on a venue earns a +5 bonus.
              </p>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-[#332c25] bg-[#1a1714] px-2 py-2 text-center">
      <p className="text-base font-bold" style={{ color: accent ? '#f5a524' : '#f5efe6' }}>
        {value}
      </p>
      <p className="mt-0.5 text-[9px] uppercase tracking-wide text-[#6f6459]">{label}</p>
    </div>
  )
}
