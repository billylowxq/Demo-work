'use client'

import { useStore } from '@/lib/store'
import { canDownvote, weightFor } from '@/lib/scoring'
import { TierBadge, Stars } from '@/components/ui'
import type { Review } from '@/lib/types'

function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  return `${Math.floor(days / 30)}mo ago`
}

export default function ReviewCard({ review }: { review: Review }) {
  const { users, me, myVote, castVote } = useStore()
  const author = users[review.authorId]
  const vote = myVote(review.id)
  const isMine = review.authorId === me.id
  const canDown = canDownvote(me)
  const weight = author ? weightFor(author) : 0.5

  return (
    <article className="rounded-2xl border border-[#332c25] bg-[#1a1714] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{author?.username ?? 'unknown'}</span>
            {author && <TierBadge user={author} />}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Stars value={review.rating} size={12} />
            <span className="text-[11px] text-[#a6998a]">{ago(review.createdAt)}</span>
          </div>
        </div>
        <span className="shrink-0 rounded-lg bg-[#241f1a] px-2 py-1 text-xs font-bold text-[#f5a524]">
          {review.rating.toFixed(1)}
        </span>
      </div>

      <p className="mt-2.5 text-[13px] leading-relaxed text-[#e6ddd1]">{review.body}</p>

      <div className="mt-3 flex items-center gap-2">
        <button
          onClick={() => !isMine && castVote(review.id, 1)}
          disabled={isMine}
          className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-35"
          style={{
            borderColor: vote === 1 ? '#34d399' : '#332c25',
            background: vote === 1 ? '#34d39922' : 'transparent',
            color: vote === 1 ? '#34d399' : '#a6998a',
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
          {review.upvotes}
        </button>

        <button
          onClick={() => !isMine && canDown && castVote(review.id, -1)}
          disabled={isMine || !canDown}
          title={!canDown ? 'Downvoting unlocks at Regular tier (50 pts)' : undefined}
          className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-35"
          style={{
            borderColor: vote === -1 ? '#ef4444' : '#332c25',
            background: vote === -1 ? '#ef444422' : 'transparent',
            color: vote === -1 ? '#ef4444' : '#a6998a',
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12l7 7 7-7" />
          </svg>
          {review.downvotes}
        </button>

        <span className="ml-auto text-[10px] text-[#6f6459]">
          counts {weight}× toward score
        </span>
      </div>

      {isMine && <p className="mt-2 text-[10px] text-[#6f6459]">You wrote this — you cannot vote on it.</p>}
      {!isMine && !canDown && (
        <p className="mt-2 text-[10px] text-[#6f6459]">
          Downvoting unlocks at Regular tier. Keeps vote brigades expensive.
        </p>
      )}
    </article>
  )
}
