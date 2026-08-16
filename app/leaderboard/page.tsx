'use client'

import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { tierFor } from '@/lib/scoring'
import { Header, TierBadge, TierLegend } from '@/components/ui'

export default function Leaderboard() {
  const { users, me } = useStore()
  const [showTiers, setShowTiers] = useState(false)

  // Restricted, suspended and banned accounts lose their place on the board.
  const ranked = useMemo(
    () =>
      Object.values(users)
        .filter((u) => u.status === 'active' && !u.isAdmin)
        .sort((a, b) => b.credibility - a.credibility),
    [users]
  )

  const hidden = useMemo(
    () => Object.values(users).filter((u) => u.status !== 'active').length,
    [users]
  )

  const medal = ['#f5a524', '#c9c4bd', '#b87333']

  return (
    <main>
      <Header title="Leaderboard" subtitle="Credibility earned, not bought." />

      <div className="px-5">
        <button
          onClick={() => setShowTiers((s) => !s)}
          className="mb-3 w-full rounded-xl border border-[#332c25] bg-[#16130f] p-3 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6f6459]">
              How weighting works
            </span>
            <span className="text-xs text-[#f5a524]">{showTiers ? 'Hide' : 'Show'}</span>
          </div>
          {showTiers && (
            <div className="mt-3">
              <TierLegend />
              <p className="mt-3 text-[11px] leading-relaxed text-[#a6998a]">
                Your tier sets how much your rating moves a venue&apos;s score. Newcomers count for
                half a vote on purpose — new accounts are where abuse lives, so a farm of fresh
                accounts has to be expensive rather than free.
              </p>
            </div>
          )}
        </button>

        <ol className="space-y-2">
          {ranked.map((u, i) => {
            const tier = tierFor(u.credibility)
            const isMe = u.id === me.id
            return (
              <li
                key={u.id}
                className="flex items-center gap-3 rounded-2xl border p-3"
                style={{
                  borderColor: isMe ? '#f5a52466' : '#332c25',
                  background: isMe ? '#f5a5240d' : '#1a1714',
                }}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                  style={{
                    background: i < 3 ? `${medal[i]}22` : '#241f1a',
                    color: i < 3 ? medal[i] : '#6f6459',
                  }}
                >
                  {i + 1}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{u.username}</span>
                    {isMe && <span className="text-[10px] font-bold text-[#f5a524]">YOU</span>}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <TierBadge user={u} />
                    <span className="text-[10px] text-[#6f6459]">
                      {u.verifiedReviews} reviews · ▲{u.upvotesReceived} ▼{u.downvotesReceived}
                    </span>
                  </div>
                </div>

                <span className="shrink-0 text-right">
                  <span className="block text-base font-bold" style={{ color: tier.accent }}>
                    {u.credibility.toLocaleString()}
                  </span>
                  <span className="block text-[9px] uppercase tracking-wide text-[#6f6459]">pts</span>
                </span>
              </li>
            )
          })}
        </ol>

        {hidden > 0 && (
          <p className="mt-4 rounded-xl border border-dashed border-[#332c25] p-3 text-center text-[11px] leading-relaxed text-[#6f6459]">
            {hidden} account{hidden === 1 ? '' : 's'} hidden from the board — restricted, suspended or
            banned. Losing the board is part of the penalty.
          </p>
        )}
      </div>
    </main>
  )
}
