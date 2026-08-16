'use client'

import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { C, Crest, TierBadge } from '@/components/ui'
import type { Review } from '@/lib/types'

type Tab = 'queue' | 'live' | 'users'

export default function Admin() {
  const { reviews, users, places, adminSetStatus, adminBan } = useStore()
  const [tab, setTab] = useState<Tab>('queue')

  const held = useMemo(() => reviews.filter((r) => r.status === 'held'), [reviews])
  const live = useMemo(
    () => reviews.filter((r) => r.status === 'live').sort((a, b) => a.auditScore - b.auditScore),
    [reviews]
  )
  const flagged = useMemo(
    () => Object.values(users).filter((u) => !u.isAdmin).sort((a, b) => a.credibility - b.credibility),
    [users]
  )

  const placeName = (id: string) => places.find((p) => p.id === id)?.name ?? 'Unknown'

  return (
    <main>
      <Crest title="Moderation" subtitle="Nothing is deleted — removed content is kept for audit." />

      <div className="wrap pt-4 pb-10 lg:pt-8 lg:pb-16">
        <div className="cut mb-3 flex gap-1 rounded-2xl p-1 lg:mb-5 lg:max-w-md" style={{ background: C.card }}>
          {([
            ['queue', `Queue ${held.length}`],
            ['live', 'Live'],
            ['users', 'Users'],
          ] as [Tab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="flex-1 cursor-pointer rounded-xl py-2 text-[11px] font-extrabold transition-colors lg:py-2.5 lg:text-[12px]"
              style={{
                background: tab === id ? C.navy : 'transparent',
                color: tab === id ? C.card : C.muted,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'queue' && (
          <div className="space-y-2.5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-3 xl:space-y-0">
            {held.map((r) => (
              <Row
                key={r.id}
                review={r}
                venue={placeName(r.placeId)}
                author={users[r.authorId]?.username}
                actions={
                  <>
                    <Action label="Publish" color={C.leaf} onClick={() => adminSetStatus(r.id, 'live')} />
                    <Action label="Reject" color={C.chili} onClick={() => adminSetStatus(r.id, 'rejected')} />
                  </>
                }
              />
            ))}
            {held.length === 0 && <Empty>Queue is clear.</Empty>}
          </div>
        )}

        {tab === 'live' && (
          <div className="space-y-2.5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-3 xl:space-y-0">
            {live.map((r) => (
              <Row
                key={r.id}
                review={r}
                venue={placeName(r.placeId)}
                author={users[r.authorId]?.username}
                actions={
                  <Action label="Remove (−25 to author)" color={C.chili} onClick={() => adminSetStatus(r.id, 'removed')} />
                }
              />
            ))}
            {live.length === 0 && <Empty>No live reviews.</Empty>}
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-2.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0 xl:grid-cols-3">
            {flagged.map((u) => (
              <div key={u.id} className="cut rounded-2xl p-3 lg:p-4" style={{ background: C.card }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold" style={{ color: C.ink }}>{u.username}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <TierBadge user={u} />
                      <span className="text-[10px]" style={{ color: C.muted }}>
                        {u.credibility} pts · ▲{u.upvotesReceived} ▼{u.downvotesReceived}
                      </span>
                    </div>
                  </div>
                  {u.status !== 'banned' ? (
                    <Action label="Ban" color={C.chili} onClick={() => adminBan(u.id)} />
                  ) : (
                    <span
                      className="shrink-0 rounded-xl px-2.5 py-1.5 text-[10px] font-extrabold"
                      style={{ background: C.chili, color: '#fffdf8' }}
                    >
                      BANNED
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

function Row({
  review,
  venue,
  author,
  actions,
}: {
  review: Review
  venue: string
  author?: string
  actions: React.ReactNode
}) {
  const tone = review.auditScore >= 70 ? C.leaf : review.auditScore >= 45 ? C.gold : C.chili
  return (
    <div className="cut relative h-full overflow-hidden rounded-2xl p-3.5 lg:p-4" style={{ background: C.card }}>
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: tone }} />
      <div className="flex items-start justify-between gap-2 pl-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold" style={{ color: C.ink }}>{venue}</p>
          <p className="mt-0.5 text-[11px]" style={{ color: C.muted }}>
            {author ?? 'unknown'} · rated {review.rating}
          </p>
        </div>
        <span
          className="shrink-0 rounded-xl px-2.5 py-1 text-[10px] font-extrabold"
          style={{ background: tone, color: '#fffdf8' }}
        >
          audit {review.auditScore}
        </span>
      </div>

      <p className="mt-2 pl-2 text-[12px] leading-relaxed" style={{ color: '#2c3e5c' }}>{review.body}</p>

      {review.heldReason && (
        <p
          className="mt-2 ml-2 rounded-xl px-3 py-2 text-[10px] leading-snug"
          style={{ background: '#f7edd9', color: '#8a6420' }}
        >
          {review.heldReason}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2 pl-2">{actions}</div>
    </div>
  )
}

function Action({ label, color, onClick }: { label: string; color: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition-transform duration-150 hover:brightness-110 active:scale-95"
      style={{ background: color, color: '#fffdf8' }}
    >
      {label}
    </button>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="rounded-2xl border-2 border-dashed p-8 text-center text-xs font-medium lg:col-span-full"
      style={{ borderColor: C.line, color: C.muted }}
    >
      {children}
    </p>
  )
}
