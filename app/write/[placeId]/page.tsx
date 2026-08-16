'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { use, useEffect, useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { canReview, POINTS } from '@/lib/scoring'
import type { AuditResult, Severity } from '@/lib/audit'

const SEV_COLOR: Record<Severity, string> = {
  ok: '#34d399',
  info: '#38bdf8',
  warn: '#f5a524',
  fail: '#ef4444',
}

export default function WriteReview({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = use(params)
  const router = useRouter()
  const { places, me, isGuest, previewAudit, submitReview } = useStore()
  const place = places.find((p) => p.id === placeId)

  const [rating, setRating] = useState(4)
  const [body, setBody] = useState('')
  const [debounced, setDebounced] = useState('')
  const [submitted, setSubmitted] = useState<AuditResult | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(body), 220)
    return () => clearTimeout(t)
  }, [body])

  const audit = useMemo(
    () => (debounced.trim().length > 0 ? previewAudit(placeId, debounced) : null),
    [debounced, placeId, previewAudit]
  )

  if (!place) return <main className="p-6 text-sm text-[#a6998a]">Venue not found.</main>

  if (isGuest) {
    return (
      <main className="p-6">
        <h1 className="text-lg font-bold">Sign in to review</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#a6998a]">
          Reading is open to everyone. Writing needs a verified account — credibility only means
          something if it is attached to a real, persistent identity.
        </p>
        <Link
          href="/auth"
          className="mt-4 block rounded-xl bg-[#f5a524] py-3 text-center text-sm font-bold text-[#100e0c]"
        >
          Sign in
        </Link>
        <Link href={`/place/${place.id}`} className="mt-2 block py-2 text-center text-sm text-[#a6998a]">
          Back to {place.name}
        </Link>
      </main>
    )
  }

  if (!canReview(me)) {
    return (
      <main className="p-6">
        <h1 className="text-lg font-bold text-[#ef4444]">Posting restricted</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#a6998a]">
          Your credibility has dropped below the threshold, so you cannot post new reviews right now.
          Your existing reviews stay visible. This is recoverable — you can appeal from your profile.
        </p>
        <Link href="/profile" className="mt-4 inline-block text-sm font-semibold text-[#f5a524]">
          Go to profile →
        </Link>
      </main>
    )
  }

  /* ---- post-submit screen ---- */
  if (submitted) {
    const passed = submitted.verdict === 'pass'
    return (
      <main className="flex min-h-[70vh] flex-col items-center justify-center px-8 text-center">
        <div
          className="pop flex h-20 w-20 items-center justify-center rounded-full text-3xl"
          style={{ background: passed ? '#34d39922' : '#f5a52422' }}
        >
          {passed ? '✓' : '⏳'}
        </div>
        <h1 className="mt-5 text-xl font-bold">{passed ? 'Published' : 'Under review'}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#a6998a]">
          {passed
            ? `Your review is live on ${place.name}.`
            : `A moderator will look at this before it goes live. You have not lost any points, and nothing is being held against you.`}
        </p>
        {passed && (
          <p className="mt-3 rounded-xl bg-[#34d39918] px-4 py-2 text-sm font-bold text-[#34d399]">
            +{POINTS.reviewLive} credibility
          </p>
        )}
        <div className="mt-7 flex w-full flex-col gap-2">
          <Link
            href={`/place/${place.id}`}
            className="rounded-xl bg-[#f5a524] py-3 text-sm font-bold text-[#100e0c]"
          >
            Back to {place.name}
          </Link>
          <button onClick={() => router.push('/')} className="py-2 text-sm text-[#a6998a]">
            Discover more places
          </button>
        </div>
      </main>
    )
  }

  const blocked = !audit || audit.verdict === 'reject'

  return (
    <main className="px-5 pt-5">
      <Link href={`/place/${place.id}`} className="inline-flex items-center gap-1 text-xs text-[#a6998a]">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Cancel
      </Link>

      <h1 className="mt-3 text-xl font-bold leading-tight">Review {place.name}</h1>
      <p className="mt-1 text-xs text-[#a6998a]">{place.cuisine} · {place.area}</p>

      {/* rating */}
      <div className="mt-5">
        <label className="text-[11px] font-semibold uppercase tracking-wide text-[#6f6459]">
          Your rating
        </label>
        <div className="mt-2 flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => setRating(n)}
              className="flex-1 rounded-lg border py-2.5 text-sm font-bold transition-colors"
              style={{
                borderColor: rating >= n ? '#f5a524' : '#332c25',
                background: rating >= n ? '#f5a52422' : 'transparent',
                color: rating >= n ? '#f5a524' : '#6f6459',
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* body */}
      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-[#6f6459]">
            What actually happened
          </label>
          <span className="text-[11px] text-[#6f6459]">{audit?.wordCount ?? 0} words</span>
        </div>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={7}
          placeholder="What did you order, what did it cost, when did you go, was there a queue? Specifics are what get a review published."
          className="mt-2 w-full resize-none rounded-xl border border-[#332c25] bg-[#1a1714] p-3 text-sm leading-relaxed outline-none placeholder:text-[#5c5248] focus:border-[#f5a524]/60"
        />
      </div>

      {/* live audit */}
      <div className="mt-3.5">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#6f6459]">
          Audit gate · live
        </p>

        {!audit ? (
          <div className="rounded-xl border border-dashed border-[#332c25] p-4 text-center text-xs text-[#6f6459]">
            Start typing and the gate will show you exactly what it sees.
          </div>
        ) : (
          <div className="slide-up rounded-xl border border-[#332c25] bg-[#16130f] p-3.5">
            <div className="flex items-center gap-3">
              <div className="relative h-11 w-11 shrink-0">
                <svg viewBox="0 0 44 44" className="-rotate-90">
                  <circle cx="22" cy="22" r="18" fill="none" stroke="#2b2520" strokeWidth="4" />
                  <circle
                    cx="22" cy="22" r="18" fill="none"
                    stroke={audit.verdict === 'pass' ? '#34d399' : audit.verdict === 'hold' ? '#f5a524' : '#ef4444'}
                    strokeWidth="4" strokeLinecap="round"
                    strokeDasharray={113}
                    strokeDashoffset={113 * (1 - audit.score / 100)}
                    style={{ transition: 'stroke-dashoffset 300ms ease' }}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold">
                  {audit.score}
                </span>
              </div>
              <p className="text-xs leading-snug text-[#e6ddd1]">{audit.headline}</p>
            </div>

            <ul className="mt-3 space-y-1.5">
              {audit.signals.map((s) => (
                <li key={s.id} className="flex gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: SEV_COLOR[s.severity] }}
                  />
                  <span className="text-[11px] leading-snug">
                    <span className="font-semibold" style={{ color: SEV_COLOR[s.severity] }}>
                      {s.label}.
                    </span>{' '}
                    <span className="text-[#a6998a]">{s.detail}</span>
                  </span>
                </li>
              ))}
            </ul>

            {audit.specificity.count < 2 && (
              <p className="mt-3 rounded-lg bg-[#f5a52412] px-2.5 py-2 text-[11px] leading-snug text-[#f5a524]">
                Add a dish name, a price, or how long you waited. That is the check almost all
                generated reviews fail — and the easiest one for a real visit to pass.
              </p>
            )}
          </div>
        )}
      </div>

      <button
        disabled={blocked}
        onClick={() => setSubmitted(submitReview(placeId, rating, body))}
        className="mt-4 w-full rounded-xl py-3.5 text-sm font-bold transition-colors disabled:cursor-not-allowed"
        style={{
          background: blocked ? '#241f1a' : audit?.verdict === 'pass' ? '#34d399' : '#f5a524',
          color: blocked ? '#6f6459' : '#100e0c',
        }}
      >
        {!audit
          ? 'Write something first'
          : audit.verdict === 'reject'
            ? 'Cannot submit as written'
            : audit.verdict === 'hold'
              ? 'Submit for review'
              : 'Publish review'}
      </button>

      <p className="mt-2.5 mb-4 text-center text-[10px] leading-relaxed text-[#6f6459]">
        &ldquo;Verified&rdquo; means this passed the audit and your account is email-verified. It does
        not mean we confirmed you ate here. We will say so plainly rather than overclaim.
      </p>
    </main>
  )
}
