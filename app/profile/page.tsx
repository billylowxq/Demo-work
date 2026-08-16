'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { useStore } from '@/lib/store'
import { POINTS, RESTRICT_BELOW, TIERS, tierFor } from '@/lib/scoring'
import { C, Crest, Stars, TierBadge } from '@/components/ui'

export default function Profile() {
  const { me, users, reviews, places, switchUser, reset, mode, isGuest, signOut, category, restartOnboarding } =
    useStore()
  const tier = tierFor(me.credibility)
  const next = TIERS[TIERS.findIndex((t) => t.id === tier.id) + 1]
  const progress = next
    ? Math.max(0, Math.min(1, (me.credibility - tier.min) / (next.min - tier.min)))
    : 1

  const mine = useMemo(
    () => reviews.filter((r) => r.authorId === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [reviews, me.id]
  )

  const placeName = (id: string) => places.find((p) => p.id === id)?.name ?? 'Unknown venue'

  return (
    <main>
      <Crest
        title="Your profile"
        subtitle={me.username}
        right={
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-base font-extrabold lg:h-20 lg:w-20 lg:text-2xl"
            style={{ background: C.card, color: C.navy, border: `2px solid ${C.goldSoft}` }}
          >
            {me.username.slice(0, 2).toUpperCase()}
          </span>
        }
      />

      {/* Standing on the left, output on the right. The DOM order is the
          phone order untouched — desktop only re-places the blocks. */}
      <div className="wrap pt-4 pb-10 lg:pt-8 lg:pb-16 xl:grid xl:grid-cols-[360px_minmax(0,1fr)] xl:items-start xl:gap-x-9">
        <div className="xl:col-start-1 xl:row-start-1">
          <div className="cut relative overflow-hidden rounded-2xl p-4" style={{ background: C.card }}>
            <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: tier.accent }} />
            <div className="flex items-center justify-between gap-3 pl-2">
              <TierBadge user={me} size="md" />
              <div className="text-right">
                <p className="text-2xl font-extrabold leading-none lg:text-3xl" style={{ color: tier.accent }}>
                  {me.credibility.toLocaleString()}
                </p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                  credibility
                </p>
              </div>
            </div>

            {next && (
              <div className="mt-4 pl-2">
                <div className="flex justify-between text-[10px] font-semibold" style={{ color: C.muted }}>
                  <span>{tier.label}</span>
                  <span>{next.min - me.credibility} pts to {next.label}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full" style={{ background: C.paper2 }}>
                  <div
                    className="h-full origin-left rounded-full"
                    style={{
                      background: tier.accent,
                      transform: `scale3d(${progress}, 1, 1)`,
                      transition: 'transform 500ms cubic-bezier(0.22,1,0.36,1)',
                    }}
                  />
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2 pl-2">
              <Cell label="Verified" value={me.verifiedReviews} tone={C.navy} />
              <Cell label="Upvotes" value={me.upvotesReceived} tone={C.leaf} />
              <Cell label="Downvotes" value={me.downvotesReceived} tone={C.chili} />
            </div>
          </div>

          {me.status !== 'active' && (
            <div className="cut mt-3 rounded-2xl p-3.5" style={{ background: '#fbe9e6' }}>
              <p className="text-sm font-extrabold" style={{ color: C.chili }}>Account {me.status}</p>
              <p className="mt-1 text-[11px] leading-relaxed" style={{ color: '#8a4238' }}>
                You dropped below {RESTRICT_BELOW} credibility. You cannot post new reviews and you are
                off the leaderboard. Existing reviews stay up at reduced weight. This is recoverable —
                an admin can restore the account on appeal.
              </p>
            </div>
          )}

          <div className="cut mt-3 rounded-2xl p-3.5" style={{ background: C.card }}>
            <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
              How points move
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px]">
              <Rule label="Review passes audit" value={`+${POINTS.reviewLive}`} good />
              <Rule label="First review on a venue" value={`+${POINTS.firstReviewBonus}`} good />
              <Rule label="Upvote received" value={`+${POINTS.upvoteReceived}`} good />
              <Rule label="Downvote received" value={String(POINTS.downvoteReceived)} />
              <Rule label="Review removed by admin" value={String(POINTS.reviewRemoved)} />
            </ul>
          </div>
        </div>

        <div className="xl:col-start-2 xl:row-start-1 xl:row-span-2">
          <div className="mt-6 flex items-center gap-3 xl:mt-0">
            <h2 className="shrink-0 text-lg font-extrabold lg:text-2xl" style={{ color: C.ink }}>
              Your reviews
            </h2>
            <span className="h-px flex-1" style={{ background: C.line }} />
            <span className="text-xs font-bold" style={{ color: C.muted }}>{mine.length}</span>
          </div>

          <div className="mt-3 space-y-2.5">
            {mine.map((r, i) => (
              <Link
                key={r.id}
                href={`/place/${r.placeId}`}
                className="rise lift cut relative block overflow-hidden rounded-2xl p-3 lg:p-4"
                style={{ background: C.card, animationDelay: `${Math.min(i, 8) * 35}ms` }}
              >
                <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: statusColor(r.status) }} />
                <div className="flex items-center justify-between gap-2 pl-2">
                  <span className="truncate text-sm font-bold lg:text-base" style={{ color: C.ink }}>
                    {placeName(r.placeId)}
                  </span>
                  <StatusPill status={r.status} />
                </div>
                <div className="mt-1 flex items-center gap-2 pl-2">
                  <Stars value={r.rating} size={11} />
                  <span className="text-[10px]" style={{ color: C.muted }}>▲{r.upvotes} ▼{r.downvotes}</span>
                </div>
                <p className="mt-1.5 line-clamp-2 pl-2 text-[11px] leading-snug lg:line-clamp-none lg:text-[13px]" style={{ color: C.muted }}>
                  {r.body}
                </p>
              </Link>
            ))}
            {mine.length === 0 && (
              <p
                className="rounded-2xl border-2 border-dashed p-6 text-center text-xs"
                style={{ borderColor: C.line, color: C.muted }}
              >
                No reviews yet. Your first one on any venue earns a bonus.
              </p>
            )}
          </div>
        </div>

        <div className="xl:col-start-1 xl:row-start-2 xl:mt-6">
          <div className="cut mt-6 flex items-center justify-between gap-3 rounded-2xl p-3.5 xl:mt-0" style={{ background: C.card }}>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                Category
              </p>
              <p className="mt-0.5 text-sm font-bold" style={{ color: C.ink }}>
                {category === 'fnb' ? 'Food & Beverage' : (category ?? 'None')}
              </p>
            </div>
            <button
              onClick={restartOnboarding}
              className="tint shrink-0 cursor-pointer rounded-xl px-3 py-2 text-[11px] font-extrabold"
              style={{ background: C.paper2, color: C.navy }}
            >
              Change
            </button>
          </div>

          {mode === 'cloud' && (
            <button
              onClick={() => signOut()}
              className="cut tint mt-6 w-full cursor-pointer rounded-2xl py-3 text-sm font-bold"
              style={{ background: C.card, color: C.muted }}
            >
              Sign out
            </button>
          )}

          {/* Prototype-only controls; hidden once real accounts exist. */}
          {mode === 'local' && (
            <div
              className="mt-8 rounded-2xl border-2 border-dashed p-3.5"
              style={{ borderColor: C.line }}
            >
              <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                Prototype controls
              </p>
              <p className="mt-1 text-[10px] leading-relaxed" style={{ color: C.muted }}>
                Switch accounts to feel the mechanics from different tiers. Not part of the real product.
              </p>
              <select
                value={me.id}
                onChange={(e) => switchUser(e.target.value)}
                className="cut mt-2 w-full cursor-pointer rounded-xl px-2.5 py-2.5 text-xs font-semibold outline-none"
                style={{ background: C.card, color: C.ink }}
              >
                {Object.values(users).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username} — {u.credibility} pts ({tierFor(u.credibility).label}
                    {u.status !== 'active' ? `, ${u.status}` : ''})
                  </option>
                ))}
              </select>
              <button
                onClick={reset}
                className="tint mt-2 w-full cursor-pointer rounded-xl py-2.5 text-xs font-bold"
                style={{ background: C.paper2, color: C.muted }}
              >
                Reset all prototype data
              </button>
            </div>
          )}

          {isGuest && (
            <Link
              href="/auth"
              className="lift cut-lift mt-6 block rounded-2xl py-3.5 text-center text-sm font-extrabold"
              style={{ background: C.gold, color: '#fffdf8' }}
            >
              Sign in to start reviewing
            </Link>
          )}
        </div>
      </div>
    </main>
  )
}

function statusColor(status: string) {
  return status === 'live' ? C.leaf : status === 'held' ? C.gold : status === 'removed' ? C.chili : C.sand
}

function Cell({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl px-2 py-2 text-center" style={{ background: C.paper2 }}>
      <p className="text-base font-extrabold leading-none" style={{ color: tone }}>{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>{label}</p>
    </div>
  )
}

function Rule({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <li className="flex justify-between">
      <span style={{ color: C.muted }}>{label}</span>
      <span className="font-extrabold" style={{ color: good ? C.leaf : C.chili }}>{value}</span>
    </li>
  )
}

function StatusPill({ status }: { status: string }) {
  const c = statusColor(status)
  return (
    <span
      className="shrink-0 rounded-full px-2.5 py-1 text-[9px] font-extrabold uppercase"
      style={{ background: c, color: '#fffdf8' }}
    >
      {status}
    </span>
  )
}
