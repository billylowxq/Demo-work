'use client'

import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { Header, TierBadge } from '@/components/ui'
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
  const flaggedUsers = useMemo(
    () => Object.values(users).filter((u) => !u.isAdmin).sort((a, b) => a.credibility - b.credibility),
    [users]
  )

  const placeName = (id: string) => places.find((p) => p.id === id)?.name ?? 'Unknown'

  return (
    <main>
      <Header title="Moderation" subtitle="Nothing here is deleted — removed content is kept for audit." />

      <div className="px-5">
        <div className="mb-3 flex gap-1 rounded-lg border border-[#332c25] p-0.5">
          {([
            ['queue', `Queue (${held.length})`],
            ['live', 'Live'],
            ['users', 'Users'],
          ] as [Tab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="flex-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors"
              style={{
                background: tab === id ? '#f5a524' : 'transparent',
                color: tab === id ? '#100e0c' : '#a6998a',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'queue' && (
          <div className="space-y-2.5">
            {held.map((r) => (
              <Row
                key={r.id}
                review={r}
                venue={placeName(r.placeId)}
                author={users[r.authorId]}
                actions={
                  <>
                    <Action label="Publish" color="#34d399" onClick={() => adminSetStatus(r.id, 'live')} />
                    <Action label="Reject" color="#ef4444" onClick={() => adminSetStatus(r.id, 'rejected')} />
                  </>
                }
              />
            ))}
            {held.length === 0 && <Empty>Queue is clear.</Empty>}
          </div>
        )}

        {tab === 'live' && (
          <div className="space-y-2.5">
            {live.map((r) => (
              <Row
                key={r.id}
                review={r}
                venue={placeName(r.placeId)}
                author={users[r.authorId]}
                actions={
                  <Action
                    label="Remove (−25 to author)"
                    color="#ef4444"
                    onClick={() => adminSetStatus(r.id, 'removed')}
                  />
                }
              />
            ))}
            {live.length === 0 && <Empty>No live reviews.</Empty>}
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-2">
            {flaggedUsers.map((u) => (
              <div key={u.id} className="rounded-2xl border border-[#332c25] bg-[#1a1714] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{u.username}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <TierBadge user={u} />
                      <span className="text-[10px] text-[#6f6459]">
                        {u.credibility} pts · ▲{u.upvotesReceived} ▼{u.downvotesReceived}
                      </span>
                    </div>
                  </div>
                  {u.status !== 'banned' ? (
                    <Action label="Ban" color="#ef4444" onClick={() => adminBan(u.id)} />
                  ) : (
                    <span className="shrink-0 rounded-lg bg-[#ef444422] px-2 py-1 text-[10px] font-bold text-[#ef4444]">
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
  author?: { username: string; credibility: number; status: string }
  actions: React.ReactNode
}) {
  return (
    <div className="rounded-2xl border border-[#332c25] bg-[#1a1714] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{venue}</p>
          <p className="mt-0.5 text-[11px] text-[#a6998a]">
            {author?.username ?? 'unknown'} · rated {review.rating}
          </p>
        </div>
        <span
          className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold"
          style={{
            background: review.auditScore >= 70 ? '#34d39922' : review.auditScore >= 45 ? '#f5a52422' : '#ef444422',
            color: review.auditScore >= 70 ? '#34d399' : review.auditScore >= 45 ? '#f5a524' : '#ef4444',
          }}
        >
          audit {review.auditScore}
        </span>
      </div>

      <p className="mt-2 text-[12px] leading-relaxed text-[#e6ddd1]">{review.body}</p>

      {review.heldReason && (
        <p className="mt-2 rounded-lg bg-[#f5a52412] px-2.5 py-1.5 text-[10px] leading-snug text-[#f5a524]">
          {review.heldReason}
        </p>
      )}

      <div className="mt-3 flex gap-2">{actions}</div>
    </div>
  )
}

function Action({ label, color, onClick }: { label: string; color: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="shrink-0 rounded-lg border px-3 py-1.5 text-[11px] font-semibold"
      style={{ borderColor: `${color}55`, background: `${color}18`, color }}
    >
      {label}
    </button>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-[#332c25] p-8 text-center text-xs text-[#6f6459]">
      {children}
    </p>
  )
}
