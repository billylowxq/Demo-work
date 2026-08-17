'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { use, useEffect, useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { canReview, POINTS } from '@/lib/scoring'
import { C } from '@/components/ui'
import type { AuditResult, Severity } from '@/lib/audit'

const SEV: Record<Severity, string> = {
  ok: C.leaf,
  info: C.blue,
  warn: C.gold,
  fail: C.chili,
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
    const t = setTimeout(() => setDebounced(body), 200)
    return () => clearTimeout(t)
  }, [body])

  const audit = useMemo(
    () => (debounced.trim().length > 0 ? previewAudit(placeId, debounced) : null),
    [debounced, placeId, previewAudit]
  )

  if (!place) return <main className="p-6 text-sm" style={{ color: C.muted }}>Venue not found.</main>

  if (isGuest) {
    return (
      <main className="p-6 lg:mx-auto lg:max-w-lg lg:py-16">
        <h1 className="text-lg font-extrabold lg:text-2xl" style={{ color: C.ink }}>Sign in to review</h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: C.muted }}>
          Reading is open to everyone. Writing needs a verified account — credibility only means
          something if it is attached to a real, persistent identity.
        </p>
        <Link
          href={`/auth?tab=register&next=${encodeURIComponent(`/write/${place.id}`)}`}
          className="lift cut-lift mt-4 block rounded-2xl py-3.5 text-center text-sm font-extrabold"
          style={{ background: C.gold, color: '#fffdf8' }}
        >
          Create an account
        </Link>
        <Link
          href={`/auth?tab=signin&next=${encodeURIComponent(`/write/${place.id}`)}`}
          className="cut tint mt-2 block rounded-2xl py-3 text-center text-sm font-bold"
          style={{ background: C.paper2, color: C.navy }}
        >
          I already have one
        </Link>
        <Link href={`/place/${place.id}`} className="mt-2 block py-2 text-center text-sm" style={{ color: C.muted }}>
          Back to {place.name}
        </Link>
      </main>
    )
  }

  if (!canReview(me)) {
    return (
      <main className="p-6 lg:mx-auto lg:max-w-lg lg:py-16">
        <h1 className="text-lg font-extrabold lg:text-2xl" style={{ color: C.chili }}>Posting restricted</h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: C.muted }}>
          Your credibility has dropped below the threshold, so you cannot post new reviews right now.
          Your existing reviews stay visible. This is recoverable — you can appeal from your profile.
        </p>
        <Link href="/profile" className="mt-4 inline-block text-sm font-bold" style={{ color: C.navy }}>
          Go to profile →
        </Link>
      </main>
    )
  }

  if (submitted) {
    const passed = submitted.verdict === 'pass'
    return (
      <main className="mx-auto flex min-h-[76vh] max-w-lg flex-col items-center justify-center px-8 text-center">
        <div
          className="pop-in flex h-24 w-24 items-center justify-center rounded-full text-4xl"
          style={{ background: passed ? C.leaf : C.gold, color: '#fffdf8' }}
        >
          {passed ? '✓' : '⏳'}
        </div>
        <h1 className="mt-5 text-2xl font-extrabold" style={{ color: C.ink }}>
          {passed ? 'Published' : 'Under review'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: C.muted }}>
          {passed
            ? `Your review is live on ${place.name}.`
            : 'A moderator will look at this before it goes live. You have not lost any points, and nothing is being held against you.'}
        </p>
        {passed && (
          <p
            className="cut mt-4 rounded-2xl px-5 py-2.5 text-sm font-extrabold"
            style={{ background: C.card, color: C.leaf }}
          >
            +{POINTS.reviewLive} credibility
          </p>
        )}
        <div className="mt-7 w-full space-y-2">
          <Link
            href={`/place/${place.id}`}
            className="cut-lift block rounded-2xl py-3.5 text-sm font-extrabold"
            style={{ background: C.navy, color: '#fffdf8' }}
          >
            Back to {place.name}
          </Link>
          <button onClick={() => router.push('/')} className="py-2 text-sm font-semibold" style={{ color: C.muted }}>
            Discover more places
          </button>
        </div>
      </main>
    )
  }

  const blocked = !audit || audit.verdict === 'reject'
  const barColor = !audit ? C.sand : audit.verdict === 'pass' ? C.leaf : audit.verdict === 'hold' ? C.gold : C.chili

  return (
    <main>
      <header
        className="paper-grain relative pt-6 pb-7 lg:pt-9 lg:pb-10"
        style={{ background: `linear-gradient(160deg, ${C.ink} 0%, ${C.navy} 100%)` }}
      >
        <div className="wrap relative">
        <Link href={`/place/${place.id}`} className="relative inline-flex items-center gap-1 text-xs font-semibold text-[#cfd9e6]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          Cancel
        </Link>
        <h1 className="relative mt-3 text-xl font-extrabold leading-tight text-[#fdf9f0] lg:text-[30px]">
          Review {place.name}
        </h1>
        <p className="relative mt-1 text-[12px] text-[#cfd9e6] lg:text-[14px]">{place.cuisine} · {place.area}</p>
        </div>
        <svg viewBox="0 0 390 16" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[-1px] h-4 w-full lg:h-6">
          <path d="M0 10c40-9 74 6 116 1s70-11 108-5 88 12 130 6 36-4 36-4v10H0z" fill={C.paper} />
        </svg>
      </header>

      {/* Composer left, live gate right. On a phone the gate sits under
          the textarea because there is nowhere else for it; on a desktop
          it can stay beside what you are typing, which is the whole point
          of showing the audit live. */}
      <div className="wrap pt-5 pb-10 lg:pt-9 lg:pb-16 xl:grid xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start xl:gap-x-9">
        <div className="xl:col-start-1 xl:row-start-1">
        <label className="text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
          Your rating
        </label>
        <div className="mt-2 flex items-center gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => setRating(n)}
              className="cut flex-1 cursor-pointer rounded-xl py-3 text-sm font-extrabold transition-transform duration-150 active:scale-95 lg:py-3.5"
              style={{
                background: rating >= n ? C.gold : C.card,
                color: rating >= n ? '#fffdf8' : C.muted,
              }}
            >
              {n}
            </button>
          ))}
        </div>

        <div className="mt-5 flex items-baseline justify-between">
          <label className="text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
            What actually happened
          </label>
          <span className="text-[11px] font-semibold" style={{ color: C.muted }}>
            {audit?.wordCount ?? 0} words
          </span>
        </div>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={7}
          placeholder="What did you order, what did it cost, when did you go, was there a queue? Specifics are what get a review published."
          className="cut mt-2 w-full resize-none rounded-2xl p-3.5 text-sm leading-relaxed outline-none"
          style={{ background: C.card, color: C.ink }}
        />

        </div>

        {/* ---- live audit ---- */}
        <div className="xl:col-start-2 xl:row-start-1 xl:sticky xl:top-6">
        <p className="mt-4 mb-2 text-[11px] font-bold uppercase tracking-wide xl:mt-0" style={{ color: C.muted }}>
          Audit gate · live
        </p>

        {!audit ? (
          <div
            className="rounded-2xl border-2 border-dashed p-5 text-center text-xs font-medium"
            style={{ borderColor: C.line, color: C.muted }}
          >
            Start typing and the gate will show you exactly what it sees.
          </div>
        ) : (
          <div className="cut relative overflow-hidden rounded-2xl p-4" style={{ background: C.card }}>
            <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: barColor }} />

            <div className="flex items-center gap-3 pl-2">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold"
                style={{ background: barColor, color: '#fffdf8' }}
              >
                {audit.score}
              </div>
              <p className="text-[12px] font-semibold leading-snug" style={{ color: C.ink }}>
                {audit.headline}
              </p>
            </div>

            {/* score bar — scaleX only, so it composites */}
            <div className="mt-3 ml-2 h-1.5 overflow-hidden rounded-full" style={{ background: C.paper2 }}>
              <div
                className="h-full origin-left rounded-full"
                style={{
                  background: barColor,
                  transform: `scale3d(${audit.score / 100}, 1, 1)`,
                  transition: 'transform 320ms cubic-bezier(0.22,1,0.36,1)',
                }}
              />
            </div>

            <ul className="mt-3 space-y-2 pl-2">
              {audit.signals.map((s) => (
                <li key={s.id} className="flex gap-2">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-sm" style={{ background: SEV[s.severity] }} />
                  <span className="text-[11px] leading-snug">
                    <span className="font-bold" style={{ color: SEV[s.severity] }}>{s.label}.</span>{' '}
                    <span style={{ color: C.muted }}>{s.detail}</span>
                  </span>
                </li>
              ))}
            </ul>

            {audit.specificity.count < 2 && (
              <p
                className="mt-3 ml-2 rounded-xl px-3 py-2 text-[11px] font-medium leading-snug"
                style={{ background: '#f7edd9', color: '#8a6420' }}
              >
                Add a dish name, a price, or how long you waited. That is the check almost all
                generated reviews fail — and the easiest one for a real visit to pass.
              </p>
            )}
          </div>
        )}

        </div>

        <div className="xl:col-start-1 xl:row-start-2">
        <button
          disabled={blocked}
          onClick={() => setSubmitted(submitReview(placeId, rating, body))}
          className="lift cut-lift mt-4 w-full cursor-pointer rounded-2xl py-4 text-sm font-extrabold transition-transform duration-150 active:scale-[0.98] disabled:cursor-not-allowed"
          style={{
            background: blocked ? C.paper2 : audit?.verdict === 'pass' ? C.leaf : C.gold,
            color: blocked ? C.muted : '#fffdf8',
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

        <p className="mt-3 mb-4 text-center text-[10px] leading-relaxed" style={{ color: C.muted }}>
          &ldquo;Verified&rdquo; means this passed the audit and your account is email-verified. It does
          not mean we confirmed you ate here. We say so plainly rather than overclaim.
        </p>
        </div>
      </div>
    </main>
  )
}
