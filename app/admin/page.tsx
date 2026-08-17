'use client'

import { useEffect, useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { tierFor } from '@/lib/scoring'
import { describeAction } from '@/lib/admin-rules'
import { C, Crest, TierBadge } from '@/components/ui'
import type { ActionResult, Place, Review, ReviewStatus, User, UserStatus } from '@/lib/types'

/* The console.
 *
 * Every button here calls a database function that re-checks the caller's
 * admin flag and writes an audit row in the same transaction. Nothing on
 * this page is load-bearing for security — hiding it would not protect
 * anything, and showing it does not grant anything. That is the point:
 * the console is a convenience over rules that hold without it.
 *
 * Destructive actions ask for a reason inline rather than through
 * window.confirm. A native dialog blocks the whole page, cannot be
 * styled, and teaches people to click through without reading. */

type Tab = 'overview' | 'queue' | 'reviews' | 'users' | 'venues' | 'log'

export default function Admin() {
  const store = useStore()
  const { isAdmin, me, mode } = store
  const [tab, setTab] = useState<Tab>('overview')
  const [flash, setFlash] = useState<ActionResult | null>(null)

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 6000)
    return () => clearTimeout(t)
  }, [flash])

  useEffect(() => {
    if (isAdmin) store.loadAdminUsers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, tab])

  if (!isAdmin) return <Locked mode={mode} username={me.username} />

  const TABS: [Tab, string, number | null][] = [
    ['overview', 'Overview', null],
    ['queue', 'Queue', store.reviews.filter((r) => r.status === 'held').length],
    ['reviews', 'Reviews', null],
    ['users', 'Users', null],
    ['venues', 'Venues', null],
    ['log', 'Audit log', null],
  ]

  return (
    <main>
      <Crest
        title="Console"
        subtitle={`Signed in as ${me.username} · every action here is logged`}
        right={
          <span
            className="hidden shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold lg:inline-block"
            style={{ background: C.gold, color: '#fffdf8' }}
          >
            ADMIN
          </span>
        }
      />

      <div className="wrap pt-4 pb-10 lg:pt-8 lg:pb-16">
        <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {TABS.map(([id, label, count]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="cut shrink-0 cursor-pointer rounded-xl px-3.5 py-2 text-[11px] font-extrabold transition-colors lg:text-[12px]"
              style={{
                background: tab === id ? C.navy : C.card,
                color: tab === id ? C.card : C.muted,
              }}
            >
              {label}
              {count !== null && count > 0 && (
                <span
                  className="ml-1.5 rounded-full px-1.5 py-0.5 text-[9px]"
                  style={{ background: tab === id ? 'rgba(255,255,255,0.22)' : C.gold, color: '#fffdf8' }}
                >
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>

        {flash && (
          <p
            className="rise mt-3 rounded-xl px-3.5 py-2.5 text-[12px] font-semibold"
            style={{
              background: flash.ok ? '#e6f2ea' : '#fbe9e6',
              color: flash.ok ? C.leaf : C.chili,
            }}
          >
            {flash.message}
          </p>
        )}

        <div className="mt-4">
          {tab === 'overview' && <Overview onJump={setTab} />}
          {tab === 'queue' && <Queue onResult={setFlash} />}
          {tab === 'reviews' && <Reviews onResult={setFlash} />}
          {tab === 'users' && <Users onResult={setFlash} />}
          {tab === 'venues' && <Venues onResult={setFlash} />}
          {tab === 'log' && <Log />}
        </div>
      </div>
    </main>
  )
}

/* ---------------------------------------------------------------
   Shared pieces
---------------------------------------------------------------- */

function Locked({ mode, username }: { mode: 'local' | 'cloud'; username: string }) {
  return (
    <main>
      <Crest title="Console" subtitle="Restricted area" />
      <div className="wrap pt-6 pb-16 lg:mx-auto lg:max-w-xl lg:pt-12">
        <div className="cut rounded-2xl p-5 text-center" style={{ background: C.card }}>
          <span
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-2xl"
            style={{ background: C.paper2, color: C.muted }}
          >
            🔒
          </span>
          <p className="mt-4 text-sm font-extrabold" style={{ color: C.ink }}>
            {username === 'guest' ? 'You are not signed in' : `${username} is not an administrator`}
          </p>
          <p className="mt-2 text-[12px] leading-relaxed" style={{ color: C.muted }}>
            Nothing on this page would work anyway — the moderation functions check the caller&apos;s
            admin flag in the database, so an unauthorised console is a page of buttons that all
            return &ldquo;permission denied&rdquo;.
          </p>
          {mode === 'local' && (
            <p
              className="mt-4 rounded-xl px-3 py-2.5 text-[11px] leading-snug"
              style={{ background: '#f7edd9', color: '#8a6420' }}
            >
              Prototype mode: switch to <strong>honest_admin</strong> in the account switcher on your
              profile to try the console.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}

function Panel({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="cut rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[12px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>{title}</h2>
        {right}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="rounded-2xl border-2 border-dashed p-8 text-center text-xs font-medium"
      style={{ borderColor: C.line, color: C.muted }}
    >
      {children}
    </p>
  )
}

function Btn({
  label, tone = C.navy, onClick, disabled,
}: { label: string; tone?: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition-transform duration-150 hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
      style={{ background: tone, color: '#fffdf8' }}
    >
      {label}
    </button>
  )
}

/** Inline reason prompt. Destructive actions cannot proceed without one —
 *  the database refuses them too, so this is the polite version of a
 *  refusal that would otherwise arrive as a Postgres error. */
function Reason({
  label, placeholder, confirmLabel, tone, extra, onCancel, onConfirm,
}: {
  label: string
  placeholder?: string
  confirmLabel: string
  tone: string
  extra?: React.ReactNode
  onCancel: () => void
  onConfirm: (reason: string) => void
}) {
  const [text, setText] = useState('')
  return (
    <div className="rise mt-3 rounded-xl p-3" style={{ background: C.paper2 }}>
      <p className="text-[11px] font-bold" style={{ color: C.ink }}>{label}</p>
      {extra}
      <input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && text.trim()) onConfirm(text)
          if (e.key === 'Escape') onCancel()
        }}
        placeholder={placeholder ?? 'Reason — recorded in the audit log'}
        className="cut mt-2 w-full rounded-xl px-3 py-2 text-[12px] outline-none"
        style={{ background: C.card, color: C.ink }}
      />
      <div className="mt-2 flex gap-2">
        <Btn label={confirmLabel} tone={tone} onClick={() => onConfirm(text)} disabled={!text.trim()} />
        <button
          onClick={onCancel}
          className="cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold"
          style={{ background: 'transparent', color: C.muted }}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="cut w-full rounded-xl px-3 py-2 text-[12px] outline-none lg:max-w-sm"
      style={{ background: C.card, color: C.ink }}
    />
  )
}

const statusTone: Record<string, string> = {
  live: C.leaf, held: C.gold, rejected: '#8a7c68', removed: C.chili,
  active: C.leaf, restricted: C.gold, suspended: '#b1743c', banned: C.chili,
}

function Pill({ text, tone }: { text: string; tone: string }) {
  return (
    <span
      className="shrink-0 rounded-full px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wide"
      style={{ background: tone, color: '#fffdf8' }}
    >
      {text}
    </span>
  )
}

function when(iso: string) {
  const d = new Date(iso)
  const mins = Math.floor((Date.now() - d.getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`
  return d.toLocaleDateString()
}

/* ---------------------------------------------------------------
   Overview
---------------------------------------------------------------- */

function Overview({ onJump }: { onJump: (t: Tab) => void }) {
  const { reviews, users, places, adminActions } = useStore()
  const held = reviews.filter((r) => r.status === 'held').length
  const live = reviews.filter((r) => r.status === 'live').length
  const removed = reviews.filter((r) => r.status === 'removed').length
  const people = Object.values(users)
  const flagged = people.filter((u) => u.status !== 'active').length
  const hidden = places.filter((p) => p.hidden).length

  const cards: [string, string, string, Tab][] = [
    ['In the queue', String(held), held ? C.gold : C.leaf, 'queue'],
    ['Live reviews', String(live), C.leaf, 'reviews'],
    ['Removed', String(removed), removed ? C.chili : C.muted, 'reviews'],
    ['Accounts', String(people.length), C.blue, 'users'],
    ['Flagged accounts', String(flagged), flagged ? C.chili : C.leaf, 'users'],
    ['Venues', `${places.length - hidden}`, C.navy, 'venues'],
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map(([label, value, tone, target]) => (
          <button
            key={label}
            onClick={() => onJump(target)}
            className="lift cut cursor-pointer rounded-2xl px-3 py-3.5 text-left"
            style={{ background: C.card }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>{label}</p>
            <p className="mt-1 text-[26px] font-extrabold leading-none" style={{ color: tone }}>{value}</p>
          </button>
        ))}
      </div>

      <Panel title="Latest actions" right={<Btn label="Open log" onClick={() => onJump('log')} />}>
        {adminActions.length === 0 ? (
          <Empty>Nothing has been moderated yet.</Empty>
        ) : (
          <ul className="space-y-2">
            {adminActions.slice(0, 6).map((a) => (
              <li key={a.id} className="flex items-baseline gap-2 text-[12px]">
                <span className="font-bold" style={{ color: C.ink }}>{a.actorName}</span>
                <span style={{ color: C.muted }}>{describeAction(a.action).toLowerCase()}</span>
                {a.targetLabel && <span className="truncate font-semibold" style={{ color: C.navy }}>{a.targetLabel}</span>}
                <span className="ml-auto shrink-0 text-[10px]" style={{ color: C.muted }}>{when(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

/* ---------------------------------------------------------------
   Queue and reviews
---------------------------------------------------------------- */

function ReviewRow({
  review, onResult, showRestore,
}: { review: Review; onResult: (r: ActionResult) => void; showRestore?: boolean }) {
  const { users, places, adminSetReviewStatus } = useStore()
  const [prompt, setPrompt] = useState<ReviewStatus | null>(null)
  const author = users[review.authorId]
  const venue = places.find((p) => p.id === review.placeId)
  const tone = review.auditScore >= 70 ? C.leaf : review.auditScore >= 45 ? C.gold : C.chili

  async function act(status: ReviewStatus, reason: string) {
    setPrompt(null)
    onResult(await adminSetReviewStatus(review.id, status, reason))
  }

  return (
    <div className="cut relative overflow-hidden rounded-2xl p-3.5 lg:p-4" style={{ background: C.card }}>
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: statusTone[review.status] }} />
      <div className="flex flex-wrap items-start justify-between gap-2 pl-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold" style={{ color: C.ink }}>{venue?.name ?? 'Unknown venue'}</p>
          <p className="mt-0.5 text-[11px]" style={{ color: C.muted }}>
            {author?.username ?? 'unknown'} · rated {review.rating} · {when(review.createdAt)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Pill text={review.status} tone={statusTone[review.status]} />
          <span className="rounded-xl px-2.5 py-1 text-[10px] font-extrabold" style={{ background: tone, color: '#fffdf8' }}>
            audit {review.auditScore}
          </span>
        </div>
      </div>

      <p className="mt-2 pl-2 text-[12px] leading-relaxed" style={{ color: '#2c3e5c' }}>{review.body}</p>

      {review.heldReason && (
        <p className="mt-2 ml-2 rounded-xl px-3 py-2 text-[10px] leading-snug" style={{ background: '#f7edd9', color: '#8a6420' }}>
          Gate: {review.heldReason}
        </p>
      )}
      {review.moderationReason && (
        <p className="mt-2 ml-2 rounded-xl px-3 py-2 text-[10px] leading-snug" style={{ background: C.paper2, color: C.muted }}>
          Moderator: {review.moderationReason}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2 pl-2">
        {review.status === 'held' && (
          <>
            <Btn label="Publish" tone={C.leaf} onClick={() => act('live', 'Approved from the queue')} />
            <Btn label="Reject" tone={C.chili} onClick={() => setPrompt('rejected')} />
          </>
        )}
        {review.status === 'live' && <Btn label="Remove" tone={C.chili} onClick={() => setPrompt('removed')} />}
        {showRestore && (review.status === 'removed' || review.status === 'rejected') && (
          <Btn label="Restore" tone={C.leaf} onClick={() => act('live', 'Restored on review')} />
        )}
      </div>

      {prompt && (
        <div className="pl-2">
          <Reason
            label={prompt === 'removed' ? 'Why is this being removed?' : 'Why is this being rejected?'}
            confirmLabel={prompt === 'removed' ? 'Remove review' : 'Reject review'}
            tone={C.chili}
            extra={
              prompt === 'removed' ? (
                <p className="mt-1 text-[10px]" style={{ color: C.muted }}>
                  Costs the author 25 credibility. Restoring returns exactly that.
                </p>
              ) : undefined
            }
            onCancel={() => setPrompt(null)}
            onConfirm={(reason) => act(prompt, reason)}
          />
        </div>
      )}
    </div>
  )
}

function Queue({ onResult }: { onResult: (r: ActionResult) => void }) {
  const { reviews } = useStore()
  const held = reviews.filter((r) => r.status === 'held')
  return (
    <div className="space-y-2.5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-3 xl:space-y-0">
      {held.map((r) => <ReviewRow key={r.id} review={r} onResult={onResult} />)}
      {held.length === 0 && <Empty>Queue is clear. Nothing is waiting on a human.</Empty>}
    </div>
  )
}

function Reviews({ onResult }: { onResult: (r: ActionResult) => void }) {
  const { reviews, users, places } = useStore()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<ReviewStatus | 'all'>('live')

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return reviews
      .filter((r) => (filter === 'all' ? true : r.status === filter))
      .filter((r) => {
        if (!needle) return true
        const venue = places.find((p) => p.id === r.placeId)?.name ?? ''
        const author = users[r.authorId]?.username ?? ''
        return (
          r.body.toLowerCase().includes(needle) ||
          venue.toLowerCase().includes(needle) ||
          author.toLowerCase().includes(needle)
        )
      })
  }, [reviews, users, places, q, filter])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Search value={q} onChange={setQ} placeholder="Search text, venue or author…" />
        <div className="cut flex gap-0.5 rounded-xl p-0.5" style={{ background: C.card }}>
          {(['live', 'held', 'removed', 'rejected', 'all'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="cursor-pointer rounded-lg px-2.5 py-1.5 text-[10px] font-extrabold capitalize"
              style={{ background: filter === f ? C.navy : 'transparent', color: filter === f ? C.card : C.muted }}
            >
              {f}
            </button>
          ))}
        </div>
        <span className="text-[11px]" style={{ color: C.muted }}>{shown.length} shown</span>
      </div>

      <div className="space-y-2.5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-3 xl:space-y-0">
        {shown.map((r) => <ReviewRow key={r.id} review={r} onResult={onResult} showRestore />)}
        {shown.length === 0 && <Empty>Nothing matches.</Empty>}
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------
   Users
---------------------------------------------------------------- */

function Users({ onResult }: { onResult: (r: ActionResult) => void }) {
  const { users, adminUsers, me } = useStore()
  const [q, setQ] = useState('')
  const [only, setOnly] = useState<'all' | 'flagged' | 'admins'>('all')

  const emailFor = useMemo(() => {
    const map = new Map<string, string | null>()
    for (const u of adminUsers ?? []) map.set(u.id, u.email)
    return map
  }, [adminUsers])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return Object.values(users)
      .filter((u) => (only === 'flagged' ? u.status !== 'active' : only === 'admins' ? u.isAdmin : true))
      .filter((u) => {
        if (!needle) return true
        return (
          u.username.toLowerCase().includes(needle) ||
          (emailFor.get(u.id) ?? '').toLowerCase().includes(needle)
        )
      })
      .sort((a, b) => b.credibility - a.credibility)
  }, [users, q, only, emailFor])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Search value={q} onChange={setQ} placeholder="Search username or email…" />
        <div className="cut flex gap-0.5 rounded-xl p-0.5" style={{ background: C.card }}>
          {(['all', 'flagged', 'admins'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setOnly(f)}
              className="cursor-pointer rounded-lg px-2.5 py-1.5 text-[10px] font-extrabold capitalize"
              style={{ background: only === f ? C.navy : 'transparent', color: only === f ? C.card : C.muted }}
            >
              {f}
            </button>
          ))}
        </div>
        <span className="text-[11px]" style={{ color: C.muted }}>{shown.length} shown</span>
      </div>

      <div className="space-y-2.5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-3 xl:space-y-0">
        {shown.map((u) => (
          <UserRow key={u.id} user={u} email={emailFor.get(u.id) ?? null} isMe={u.id === me.id} onResult={onResult} />
        ))}
        {shown.length === 0 && <Empty>Nobody matches.</Empty>}
      </div>
    </div>
  )
}

type UserPrompt = { kind: 'status'; next: UserStatus } | { kind: 'credibility' } | { kind: 'admin'; grant: boolean }

function UserRow({
  user, email, isMe, onResult,
}: { user: User; email: string | null; isMe: boolean; onResult: (r: ActionResult) => void }) {
  const { adminSetUserStatus, adminAdjustCredibility, adminSetAdmin } = useStore()
  const [prompt, setPrompt] = useState<UserPrompt | null>(null)
  const [delta, setDelta] = useState('')
  const tier = tierFor(user.credibility)

  async function run(reason: string) {
    if (!prompt) return
    setPrompt(null)
    if (prompt.kind === 'status') onResult(await adminSetUserStatus(user.id, prompt.next, reason))
    if (prompt.kind === 'credibility') onResult(await adminAdjustCredibility(user.id, Number(delta), reason))
    if (prompt.kind === 'admin') onResult(await adminSetAdmin(user.id, prompt.grant, reason))
    setDelta('')
  }

  return (
    <div className="cut relative h-full overflow-hidden rounded-2xl p-3.5 lg:p-4" style={{ background: C.card }}>
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: statusTone[user.status] }} />
      <div className="flex flex-wrap items-start justify-between gap-2 pl-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold" style={{ color: C.ink }}>
            {user.username}
            {isMe && <span className="text-[10px] font-extrabold" style={{ color: C.gold }}>YOU</span>}
            {user.isAdmin && <Pill text="admin" tone={C.navy} />}
          </p>
          {email && <p className="mt-0.5 truncate text-[11px]" style={{ color: C.muted }}>{email}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <TierBadge user={user} />
            <span className="text-[10px]" style={{ color: C.muted }}>
              {user.verifiedReviews} reviews · ▲{user.upvotesReceived} ▼{user.downvotesReceived}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-extrabold leading-none" style={{ color: tier.accent }}>
            {user.credibility.toLocaleString()}
          </p>
          <Pill text={user.status} tone={statusTone[user.status]} />
        </div>
      </div>

      {user.statusReason && (
        <p className="mt-2 ml-2 rounded-xl px-3 py-2 text-[10px] leading-snug" style={{ background: C.paper2, color: C.muted }}>
          {user.statusReason}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2 pl-2">
        {user.status !== 'active' && (
          <Btn label="Restore" tone={C.leaf} onClick={() => setPrompt({ kind: 'status', next: 'active' })} />
        )}
        {user.status !== 'restricted' && (
          <Btn label="Restrict" tone={C.gold} onClick={() => setPrompt({ kind: 'status', next: 'restricted' })} />
        )}
        {user.status !== 'suspended' && (
          <Btn label="Suspend" tone="#b1743c" onClick={() => setPrompt({ kind: 'status', next: 'suspended' })} />
        )}
        {user.status !== 'banned' && (
          <Btn label="Ban" tone={C.chili} onClick={() => setPrompt({ kind: 'status', next: 'banned' })} />
        )}
        <Btn label="Adjust points" tone={C.blue} onClick={() => setPrompt({ kind: 'credibility' })} />
        <Btn
          label={user.isAdmin ? 'Revoke admin' : 'Make admin'}
          tone={C.navy}
          onClick={() => setPrompt({ kind: 'admin', grant: !user.isAdmin })}
        />
      </div>

      {prompt && (
        <div className="pl-2">
          <Reason
            label={
              prompt.kind === 'status'
                ? prompt.next === 'active'
                  ? `Restore ${user.username}?`
                  : `Why is ${user.username} being ${prompt.next}?`
                : prompt.kind === 'credibility'
                  ? `Adjust ${user.username}'s credibility`
                  : prompt.grant
                    ? `Give ${user.username} admin rights?`
                    : `Remove ${user.username}'s admin rights?`
            }
            confirmLabel={
              prompt.kind === 'status'
                ? prompt.next === 'active' ? 'Restore' : `Confirm ${prompt.next}`
                : prompt.kind === 'credibility' ? 'Apply adjustment' : prompt.grant ? 'Grant admin' : 'Revoke admin'
            }
            tone={prompt.kind === 'status' && prompt.next !== 'active' ? C.chili : C.navy}
            extra={
              prompt.kind === 'credibility' ? (
                <input
                  value={delta}
                  onChange={(e) => setDelta(e.target.value.replace(/[^-0-9]/g, ''))}
                  placeholder="e.g. -50 or 100"
                  inputMode="numeric"
                  className="cut mt-2 w-full rounded-xl px-3 py-2 text-[12px] outline-none"
                  style={{ background: C.card, color: C.ink }}
                />
              ) : prompt.kind === 'status' && prompt.next === 'banned' ? (
                <p className="mt-1 text-[10px]" style={{ color: C.muted }}>
                  Their reviews stay up for the record but stop counting toward any venue score.
                </p>
              ) : undefined
            }
            onCancel={() => { setPrompt(null); setDelta('') }}
            onConfirm={run}
          />
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------
   Venues
---------------------------------------------------------------- */

const blank = { id: undefined as string | undefined, name: '', cuisine: '', area: '', address: '', lat: '', lng: '', priceBand: 2 }

function Venues({ onResult }: { onResult: (r: ActionResult) => void }) {
  const { places, reviews, adminUpsertPlace, adminSetPlaceHidden, adminMergePlaces } = useStore()
  const [q, setQ] = useState('')
  const [form, setForm] = useState<typeof blank | null>(null)
  const [hiding, setHiding] = useState<string | null>(null)
  const [merging, setMerging] = useState<string | null>(null)
  const [mergeInto, setMergeInto] = useState('')

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return places
      .filter((p) => !needle || `${p.name} ${p.area} ${p.cuisine}`.toLowerCase().includes(needle))
      .sort((a, b) => Number(a.hidden) - Number(b.hidden) || a.name.localeCompare(b.name))
  }, [places, q])

  async function save() {
    if (!form) return
    const res = await adminUpsertPlace(
      {
        id: form.id,
        name: form.name,
        cuisine: form.cuisine,
        area: form.area,
        address: form.address,
        lat: Number(form.lat),
        lng: Number(form.lng),
        priceBand: form.priceBand as Place['priceBand'],
      },
      form.id ? 'Edited in the console' : 'Added in the console'
    )
    onResult(res)
    if (res.ok) setForm(null)
  }

  const input = 'cut w-full rounded-xl px-3 py-2 text-[12px] outline-none'
  const istyle = { background: C.card, color: C.ink }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Search value={q} onChange={setQ} placeholder="Search venues…" />
        <Btn label="+ Add venue" tone={C.gold} onClick={() => setForm({ ...blank })} />
        <span className="text-[11px]" style={{ color: C.muted }}>{shown.length} shown</span>
      </div>

      {form && (
        <Panel title={form.id ? 'Edit venue' : 'New venue'}>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <input className={`${input} col-span-2`} style={istyle} placeholder="Name"
                   value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={input} style={istyle} placeholder="Cuisine"
                   value={form.cuisine} onChange={(e) => setForm({ ...form, cuisine: e.target.value })} />
            <input className={input} style={istyle} placeholder="Area"
                   value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
            <input className={`${input} col-span-2`} style={istyle} placeholder="Address"
                   value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <input className={input} style={istyle} placeholder="Latitude" inputMode="decimal"
                   value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} />
            <input className={input} style={istyle} placeholder="Longitude" inputMode="decimal"
                   value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} />
            <select className={input} style={istyle} value={form.priceBand}
                    onChange={(e) => setForm({ ...form, priceBand: Number(e.target.value) })}>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{'$'.repeat(n)}</option>)}
            </select>
          </div>
          <div className="mt-3 flex gap-2">
            <Btn label={form.id ? 'Save changes' : 'Add venue'} tone={C.leaf} onClick={save} disabled={!form.name.trim()} />
            <button onClick={() => setForm(null)} className="cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold" style={{ color: C.muted }}>
              Cancel
            </button>
          </div>
        </Panel>
      )}

      <div className="space-y-2.5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-3 xl:space-y-0">
        {shown.map((p) => {
          const count = reviews.filter((r) => r.placeId === p.id && r.status === 'live').length
          return (
            <div key={p.id} className="cut relative h-full overflow-hidden rounded-2xl p-3.5 lg:p-4" style={{ background: C.card }}>
              <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: p.hidden ? C.chili : C.leaf }} />
              <div className="flex items-start justify-between gap-2 pl-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold" style={{ color: C.ink }}>{p.name}</p>
                  <p className="mt-0.5 truncate text-[11px]" style={{ color: C.muted }}>
                    {p.cuisine} · {p.area} · {'$'.repeat(p.priceBand)} · {count} live
                  </p>
                  <p className="mt-0.5 truncate text-[10px]" style={{ color: '#9b8f7d' }}>{p.address}</p>
                </div>
                {p.hidden && <Pill text={p.mergedInto ? 'merged' : 'hidden'} tone={C.chili} />}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 pl-2">
                <Btn label="Edit" onClick={() => setForm({
                  id: p.id, name: p.name, cuisine: p.cuisine, area: p.area, address: p.address,
                  lat: String(p.lat), lng: String(p.lng), priceBand: p.priceBand,
                })} />
                {p.hidden ? (
                  <Btn label="Restore" tone={C.leaf} onClick={async () => onResult(await adminSetPlaceHidden(p.id, false, 'Restored in the console'))} />
                ) : (
                  <>
                    <Btn label="Hide" tone={C.chili} onClick={() => setHiding(p.id)} />
                    <Btn label="Merge into…" tone={C.blue} onClick={() => { setMerging(p.id); setMergeInto('') }} />
                  </>
                )}
              </div>

              {hiding === p.id && (
                <div className="pl-2">
                  <Reason
                    label={`Why is ${p.name} being hidden?`}
                    confirmLabel="Hide venue"
                    tone={C.chili}
                    onCancel={() => setHiding(null)}
                    onConfirm={async (reason) => { setHiding(null); onResult(await adminSetPlaceHidden(p.id, true, reason)) }}
                  />
                </div>
              )}

              {merging === p.id && (
                <div className="pl-2">
                  <Reason
                    label={`Merge ${p.name} into another venue`}
                    confirmLabel="Merge"
                    tone={C.blue}
                    extra={
                      <>
                        <select
                          value={mergeInto}
                          onChange={(e) => setMergeInto(e.target.value)}
                          className="cut mt-2 w-full cursor-pointer rounded-xl px-3 py-2 text-[12px] outline-none"
                          style={{ background: C.card, color: C.ink }}
                        >
                          <option value="">Choose the surviving venue…</option>
                          {places.filter((x) => x.id !== p.id && !x.hidden).map((x) => (
                            <option key={x.id} value={x.id}>{x.name} — {x.area}</option>
                          ))}
                        </select>
                        <p className="mt-1 text-[10px]" style={{ color: C.muted }}>
                          Reviews move across. Where the same person reviewed both, the duplicate is
                          removed rather than silently dropped.
                        </p>
                      </>
                    }
                    onCancel={() => setMerging(null)}
                    onConfirm={async (reason) => {
                      if (!mergeInto) return
                      setMerging(null)
                      onResult(await adminMergePlaces(p.id, mergeInto, reason))
                    }}
                  />
                </div>
              )}
            </div>
          )
        })}
        {shown.length === 0 && <Empty>No venues match.</Empty>}
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------
   Audit log
---------------------------------------------------------------- */

function Log() {
  const { adminActions } = useStore()
  const [q, setQ] = useState('')

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return adminActions
    return adminActions.filter((a) =>
      `${a.actorName} ${describeAction(a.action)} ${a.targetLabel ?? ''} ${a.reason ?? ''}`
        .toLowerCase()
        .includes(needle)
    )
  }, [adminActions, q])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Search value={q} onChange={setQ} placeholder="Search the log…" />
        <span className="text-[11px]" style={{ color: C.muted }}>{shown.length} entries</span>
      </div>

      <Panel
        title="Append-only"
        right={<span className="text-[10px]" style={{ color: C.muted }}>no role can edit or delete these rows</span>}
      >
        {shown.length === 0 ? (
          <Empty>Nothing logged yet.</Empty>
        ) : (
          <ul className="space-y-2">
            {shown.map((a) => (
              <li key={a.id} className="rounded-xl p-2.5" style={{ background: C.paper2 }}>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-[12px] font-extrabold" style={{ color: C.ink }}>{a.actorName}</span>
                  <span className="text-[12px]" style={{ color: C.muted }}>{describeAction(a.action).toLowerCase()}</span>
                  {a.targetLabel && (
                    <span className="text-[12px] font-bold" style={{ color: C.navy }}>{a.targetLabel}</span>
                  )}
                  <span className="ml-auto text-[10px]" style={{ color: C.muted }}>
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
                {a.reason && (
                  <p className="mt-1 text-[11px] italic" style={{ color: C.muted }}>“{a.reason}”</p>
                )}
                {Object.keys(a.meta).length > 0 && (
                  <p className="mt-1 font-mono text-[10px]" style={{ color: '#9b8f7d' }}>
                    {Object.entries(a.meta).map(([k, v]) => `${k}=${String(v)}`).join('  ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
