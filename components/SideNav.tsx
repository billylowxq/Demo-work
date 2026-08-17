'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useStore } from '@/lib/store'
import { TIERS, tierFor } from '@/lib/scoring'
import { C } from './ui'

/* Desktop side rail.

   The phone build navigates from a bottom tab bar, which is the right
   answer for a thumb and the wrong one for a mouse — at desktop width it
   sits a mile from the content and wastes the whole left margin. This
   rail replaces it above 1024px and carries what a tab bar cannot: the
   signed-in identity and the credibility standing, visible on every
   screen. Credibility is the product's whole argument, so it should not
   be something you have to navigate to a profile page to see. */

const LINKS = [
  {
    href: '/',
    label: 'Discover',
    hint: 'Venues and the map',
    icon: 'M3 11l9-8 9 8v9a2 2 0 01-2 2h-4v-6H9v6H5a2 2 0 01-2-2z',
  },
  {
    href: '/leaderboard',
    label: 'Leaderboard',
    hint: 'Who is trusted',
    icon: 'M4 20V10m6 10V4m6 16v-7',
  },
  {
    href: '/profile',
    label: 'Profile',
    hint: 'Your reviews and points',
    icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 1116 0z',
  },
  {
    href: '/admin',
    label: 'Moderation',
    hint: 'Queue and accounts',
    icon: 'M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z',
  },
]

export default function SideNav() {
  const path = usePathname()
  const { me, mode, isGuest, isAdmin } = useStore()
  const tier = tierFor(me.credibility)
  const next = TIERS[TIERS.findIndex((t) => t.id === tier.id) + 1]
  const progress = next
    ? Math.max(0, Math.min(1, (me.credibility - tier.min) / (next.min - tier.min)))
    : 1

  return (
    <aside
      className="rail paper-grain relative hidden flex-col lg:flex"
      style={{
        background: `linear-gradient(180deg, #0d1f3c 0%, ${C.ink} 42%, ${C.navy} 100%)`,
      }}
    >
      <div className="relative flex h-full flex-col px-5 py-7">
        {/* ---- wordmark ---- */}
        <Link href="/" className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg font-black"
            style={{ background: C.gold, color: '#fffdf8' }}
          >
            ✓
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-black leading-tight text-[#fdf9f0]">
              The Honest App
            </span>
            <span
              className="block text-[9px] font-bold uppercase tracking-[0.2em]"
              style={{ color: C.goldSoft }}
            >
              Kuala Lumpur
            </span>
          </span>
        </Link>

        {/* ---- primary navigation ---- */}
        <nav className="mt-8 space-y-1">
          {LINKS.filter((l) => l.href !== '/admin' || isAdmin).map((l) => {
            const active = l.href === '/' ? path === '/' : path.startsWith(l.href)
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? 'page' : undefined}
                className="group relative flex items-center gap-3 rounded-2xl px-3 py-2.5"
                style={{
                  background: active ? 'rgba(253,249,240,0.12)' : 'transparent',
                  transition: 'background-color 160ms ease',
                }}
              >
                {active && (
                  <span
                    className="absolute inset-y-2 left-0 w-1 rounded-full"
                    style={{ background: C.goldSoft }}
                  />
                )}
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: active ? C.gold : 'rgba(253,249,240,0.08)' }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={active ? '#fffdf8' : '#9fb0c6'}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={l.icon} />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span
                    className="block text-[13px] font-bold leading-tight"
                    style={{ color: active ? '#fdf9f0' : '#c3d0e2' }}
                  >
                    {l.label}
                  </span>
                  <span className="block truncate text-[10px]" style={{ color: '#7f93b0' }}>
                    {l.hint}
                  </span>
                </span>
              </Link>
            )
          })}
        </nav>

        <div className="flex-1" />

        {/* ---- standing ---- */}
        <div
          className="rounded-2xl p-3.5"
          style={{ background: 'rgba(253,249,240,0.08)' }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold"
              style={{ background: C.card, color: C.navy, border: `2px solid ${C.goldSoft}` }}
            >
              {me.username.slice(0, 2).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold text-[#fdf9f0]">
                {me.username}
              </span>
              <span className="block text-[10px]" style={{ color: '#93a6c0' }}>
                {me.status === 'active' ? tier.label : `Account ${me.status}`} · {tier.weight}× weight
              </span>
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-[22px] font-extrabold leading-none" style={{ color: C.goldSoft }}>
              {me.credibility.toLocaleString()}
            </span>
            <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: '#7f93b0' }}>
              credibility
            </span>
          </div>

          {next && (
            <>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full"
                style={{ background: 'rgba(253,249,240,0.14)' }}
              >
                <div
                  className="h-full origin-left rounded-full"
                  style={{
                    background: C.goldSoft,
                    transform: `scale3d(${progress}, 1, 1)`,
                    transition: 'transform 500ms cubic-bezier(0.22,1,0.36,1)',
                  }}
                />
              </div>
              <p className="mt-1.5 text-[10px]" style={{ color: '#7f93b0' }}>
                {next.min - me.credibility} pts to {next.label}
              </p>
            </>
          )}
        </div>

        <p className="mt-3 text-[10px] leading-relaxed" style={{ color: '#6b7f9c' }}>
          {isGuest
            ? 'Browsing as a guest. Writing needs a verified account.'
            : mode === 'local'
              ? 'Prototype mode — data is stored in this browser only.'
              : 'Signed in. Reviews are shared and audited.'}
        </p>
      </div>
    </aside>
  )
}
