'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { useStore } from '@/lib/store'
import { POINTS, RESTRICT_BELOW, TIERS, tierFor } from '@/lib/scoring'
import { Header, Stars, TierBadge } from '@/components/ui'

export default function Profile() {
  const { me, users, reviews, places, switchUser, reset, mode, isGuest, signOut } = useStore()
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
      <Header title="Your profile" />

      <div className="px-5">
        <div className="rounded-2xl border border-[#332c25] bg-[#1a1714] p-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold"
              style={{ background: `${tier.accent}22`, color: tier.accent }}
            >
              {me.username.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{me.username}</p>
              <div className="mt-1"><TierBadge user={me} size="md" /></div>
            </div>
            <div className="text-right">
              <p className="text-xl font-bold" style={{ color: tier.accent }}>
                {me.credibility.toLocaleString()}
              </p>
              <p className="text-[9px] uppercase tracking-wide text-[#6f6459]">credibility</p>
            </div>
          </div>

          {next && (
            <div className="mt-4">
              <div className="flex justify-between text-[10px] text-[#6f6459]">
                <span>{tier.label}</span>
                <span>{next.min - me.credibility} pts to {next.label}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#2b2520]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${progress * 100}%`, background: tier.accent }}
                />
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2">
            <Cell label="Verified" value={me.verifiedReviews} />
            <Cell label="Upvotes" value={me.upvotesReceived} accent="#34d399" />
            <Cell label="Downvotes" value={me.downvotesReceived} accent="#ef4444" />
          </div>
        </div>

        {me.status !== 'active' && (
          <div className="mt-3 rounded-2xl border border-[#ef444455] bg-[#ef44440d] p-3.5">
            <p className="text-sm font-bold text-[#ef4444]">Account {me.status}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#a6998a]">
              You dropped below {RESTRICT_BELOW} credibility. You cannot post new reviews and you are
              off the leaderboard. Existing reviews stay up at reduced weight. This is recoverable —
              an admin can restore the account on appeal.
            </p>
          </div>
        )}

        <div className="mt-3 rounded-2xl border border-[#332c25] bg-[#16130f] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6f6459]">
            How points move
          </p>
          <ul className="mt-2 space-y-1 text-[11px]">
            <Rule label="Review passes audit" value={`+${POINTS.reviewLive}`} good />
            <Rule label="First review on a venue" value={`+${POINTS.firstReviewBonus}`} good />
            <Rule label="Upvote received" value={`+${POINTS.upvoteReceived}`} good />
            <Rule label="Downvote received" value={String(POINTS.downvoteReceived)} />
            <Rule label="Review removed by admin" value={String(POINTS.reviewRemoved)} />
          </ul>
        </div>

        <h2 className="mt-6 mb-2 text-sm font-bold">Your reviews ({mine.length})</h2>
        <div className="space-y-2">
          {mine.map((r) => (
            <Link
              key={r.id}
              href={`/place/${r.placeId}`}
              className="block rounded-2xl border border-[#332c25] bg-[#1a1714] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold">{placeName(r.placeId)}</span>
                <StatusPill status={r.status} />
              </div>
              <div className="mt-1 flex items-center gap-2">
                <Stars value={r.rating} size={11} />
                <span className="text-[10px] text-[#6f6459]">▲{r.upvotes} ▼{r.downvotes}</span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[#a6998a]">{r.body}</p>
            </Link>
          ))}
          {mine.length === 0 && (
            <p className="rounded-2xl border border-dashed border-[#332c25] p-6 text-center text-xs text-[#6f6459]">
              No reviews yet. Your first one on any venue earns a bonus.
            </p>
          )}
        </div>

        {mode === 'cloud' && (
          <button
            onClick={() => signOut()}
            className="mt-6 w-full rounded-xl border border-[#332c25] py-2.5 text-sm text-[#a6998a]"
          >
            Sign out
          </button>
        )}

        {/* Prototype-only controls; hidden once real accounts exist. */}
        {mode === 'local' && (
        <div className="mt-8 rounded-2xl border border-dashed border-[#332c25] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6f6459]">
            Prototype controls
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-[#6f6459]">
            Switch accounts to feel the mechanics from different tiers. Not part of the real product.
          </p>
          <select
            value={me.id}
            onChange={(e) => switchUser(e.target.value)}
            className="mt-2 w-full rounded-lg border border-[#332c25] bg-[#1a1714] px-2 py-2 text-xs outline-none"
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
            className="mt-2 w-full rounded-lg border border-[#332c25] py-2 text-xs text-[#a6998a]"
          >
            Reset all prototype data
          </button>
        </div>
        )}

        {isGuest && (
          <Link
            href="/auth"
            className="mt-6 block rounded-xl bg-[#f5a524] py-3 text-center text-sm font-bold text-[#100e0c]"
          >
            Sign in to start reviewing
          </Link>
        )}
      </div>
    </main>
  )
}

function Cell({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="rounded-xl bg-[#241f1a] px-2 py-2 text-center">
      <p className="text-sm font-bold" style={{ color: accent ?? '#f5efe6' }}>{value}</p>
      <p className="mt-0.5 text-[9px] uppercase tracking-wide text-[#6f6459]">{label}</p>
    </div>
  )
}

function Rule({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <li className="flex justify-between">
      <span className="text-[#a6998a]">{label}</span>
      <span className="font-bold" style={{ color: good ? '#34d399' : '#ef4444' }}>{value}</span>
    </li>
  )
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    live: '#34d399',
    held: '#f5a524',
    removed: '#ef4444',
    rejected: '#6f6459',
  }
  const c = map[status] ?? '#6f6459'
  return (
    <span
      className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase"
      style={{ background: `${c}1f`, color: c }}
    >
      {status}
    </span>
  )
}
