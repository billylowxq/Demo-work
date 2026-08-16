'use client'

import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { tierFor } from '@/lib/scoring'
import { C, Crest, TierBadge, TierLegend } from '@/components/ui'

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

  const hidden = useMemo(() => Object.values(users).filter((u) => u.status !== 'active').length, [users])
  const medal = [C.gold, '#9fa8b3', '#b1743c']

  return (
    <main>
      <Crest title="Leaderboard" subtitle="Credibility earned, not bought." />

      {/* On a phone the tier table is a disclosure because it would push
          the board off screen. Desktop has a column to spare, so it is
          simply open — the weighting is the argument, not a footnote. */}
      <div className="wrap pt-4 pb-10 lg:pt-8 lg:pb-16 xl:grid xl:grid-cols-[330px_minmax(0,1fr)] xl:items-start xl:gap-9">
        <aside className="xl:sticky xl:top-6">
          <div className="cut rounded-2xl p-3.5 lg:p-4" style={{ background: C.card }}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                How weighting works
              </span>
              <button
                onClick={() => setShowTiers((s) => !s)}
                className="cursor-pointer text-xs font-bold lg:hidden"
                style={{ color: C.navy }}
              >
                {showTiers ? 'Hide' : 'Show'}
              </button>
            </div>

            <div className={showTiers ? 'rise mt-3' : 'hidden lg:mt-3 lg:block'}>
              <TierLegend />
              <p className="mt-3 text-[11px] leading-relaxed" style={{ color: C.muted }}>
                Your tier sets how much your rating moves a venue&apos;s score. Newcomers count for
                half a vote on purpose — new accounts are where abuse lives, so a farm of fresh
                accounts has to be expensive rather than free.
              </p>
            </div>
          </div>

          {hidden > 0 && (
            <p
              className="mt-3 hidden rounded-2xl border-2 border-dashed p-3.5 text-[11px] leading-relaxed xl:block"
              style={{ borderColor: C.line, color: C.muted }}
            >
              {hidden} account{hidden === 1 ? '' : 's'} hidden from the board — restricted, suspended or
              banned. Losing the board is part of the penalty.
            </p>
          )}
        </aside>

        <div>
          <ol className="mt-3 space-y-2.5 xl:mt-0">
            {ranked.map((u, i) => {
              const tier = tierFor(u.credibility)
              const isMe = u.id === me.id
              return (
                <li
                  key={u.id}
                  className="rise lift cut relative flex items-center gap-3 overflow-hidden rounded-2xl p-3 lg:gap-4 lg:p-4"
                  style={{
                    background: isMe ? '#fdf3dd' : C.card,
                    animationDelay: `${Math.min(i, 9) * 35}ms`,
                  }}
                >
                  <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: tier.accent }} />
                  <span
                    className="ml-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold lg:h-11 lg:w-11 lg:text-base"
                    style={{
                      background: i < 3 ? medal[i] : C.paper2,
                      color: i < 3 ? '#fffdf8' : C.muted,
                    }}
                  >
                    {i + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold lg:text-base" style={{ color: C.ink }}>
                        {u.username}
                      </span>
                      {isMe && <span className="text-[10px] font-extrabold" style={{ color: C.gold }}>YOU</span>}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <TierBadge user={u} />
                      <span className="text-[10px] lg:text-[11px]" style={{ color: C.muted }}>
                        {u.verifiedReviews} reviews · ▲{u.upvotesReceived} ▼{u.downvotesReceived}
                      </span>
                    </div>
                  </div>

                  <span className="shrink-0 text-right">
                    <span className="block text-lg font-extrabold leading-none lg:text-2xl" style={{ color: tier.accent }}>
                      {u.credibility.toLocaleString()}
                    </span>
                    <span className="block text-[9px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                      pts
                    </span>
                  </span>
                </li>
              )
            })}
          </ol>

          {hidden > 0 && (
            <p
              className="mt-4 rounded-2xl border-2 border-dashed p-3.5 text-center text-[11px] leading-relaxed xl:hidden"
              style={{ borderColor: C.line, color: C.muted }}
            >
              {hidden} account{hidden === 1 ? '' : 's'} hidden from the board — restricted, suspended or
              banned. Losing the board is part of the penalty.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
