'use client'

import { useStore } from '@/lib/store'
import { canDownvote, weightFor } from '@/lib/scoring'
import { C, Stars, TierBadge } from '@/components/ui'
import SwipeToVote from '@/components/SwipeToVote'
import type { Review } from '@/lib/types'

function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  return `${Math.floor(days / 30)}mo ago`
}

export default function ReviewCard({ review }: { review: Review }) {
  const { users, me, myVote, castVote, isGuest } = useStore()
  const author = users[review.authorId]
  const vote = myVote(review.id)
  const isMine = review.authorId === me.id
  /* A guest keeps live buttons: pressing one raises the sign-in panel,
     which explains far more than a disabled control does. */
  const canDown = isGuest || (canDownvote(me) && !isMine)
  const canUp = isGuest || !isMine
  const weight = author ? weightFor(author) : 0.5

  const reason = isGuest
    ? 'sign in to vote'
    : isMine
      ? 'your own review'
      : !canDownvote(me)
        ? 'upvote only — Regular tier unlocks downvotes'
        : undefined

  return (
    <SwipeToVote
      canUpvote={canUp}
      canDownvote={canDown}
      disabledReason={reason}
      onUpvote={() => castVote(review.id, 1)}
      onDownvote={() => castVote(review.id, -1)}
    >
      <article
        className="cut relative overflow-hidden rounded-2xl p-3.5"
        style={{ background: C.card }}
      >
        <span
          className="absolute inset-y-0 left-0 w-1.5"
          style={{ background: author ? (author.status === 'active' ? C.blue : C.chili) : C.sand }}
        />

        <div className="flex items-start justify-between gap-2 pl-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-bold" style={{ color: C.ink }}>
                {author?.username ?? 'unknown'}
              </span>
              {author && <TierBadge user={author} />}
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Stars value={review.rating} size={12} />
              <span className="text-[11px]" style={{ color: C.muted }}>
                {ago(review.createdAt)}
              </span>
            </div>
          </div>
          <span
            className="shrink-0 rounded-xl px-2.5 py-1 text-sm font-extrabold"
            style={{ background: C.paper2, color: C.navy }}
          >
            {review.rating.toFixed(1)}
          </span>
        </div>

        <p className="mt-2.5 pl-2 text-[13px] leading-relaxed" style={{ color: '#2c3e5c' }}>
          {review.body}
        </p>

        <div className="mt-3 flex items-center gap-2 pl-2">
          <button
            onClick={() => canUp && castVote(review.id, 1)}
            disabled={!canUp}
            className="tint flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-transform duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              background: vote === 1 ? C.leaf : C.paper2,
              color: vote === 1 ? C.card : C.muted,
            }}
          >
            ▲ {review.upvotes}
          </button>

          <button
            onClick={() => canDown && castVote(review.id, -1)}
            disabled={!canDown}
            className="tint flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-transform duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              background: vote === -1 ? C.chili : C.paper2,
              color: vote === -1 ? C.card : C.muted,
            }}
          >
            ▼ {review.downvotes}
          </button>

          <span className="ml-auto text-[10px] font-medium" style={{ color: C.muted }}>
            counts {weight}×
          </span>
        </div>

        {/* The gesture hint is a lie on a desktop — there is nothing to
            swipe with a mouse, and telling someone to swipe reads as a
            phone app that was never adapted. */}
        {reason && (
          <p className="mt-2 pl-2 text-[10px]" style={{ color: C.muted }}>
            {isGuest ? (
              'Voting needs an account. Reading does not.'
            ) : isMine ? (
              'You wrote this — you cannot vote on it.'
            ) : (
              <>
                <span className="lg:hidden">Swipe right to upvote. {reason}</span>
                <span className="hidden lg:inline">{reason}</span>
              </>
            )}
          </p>
        )}
        {!reason && (
          <p className="mt-2 pl-2 text-[10px]" style={{ color: C.muted }}>
            <span className="lg:hidden">Swipe right to upvote, left to downvote.</span>
            <span className="hidden lg:inline">Vote with the arrows above.</span>
          </p>
        )}
      </article>
    </SwipeToVote>
  )
}
