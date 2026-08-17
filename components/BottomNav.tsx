'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useStore } from '@/lib/store'
import { C } from './ui'

const TABS = [
  { href: '/', label: 'Discover', icon: 'M3 11l9-8 9 8v9a2 2 0 01-2 2h-4v-6H9v6H5a2 2 0 01-2-2z' },
  { href: '/leaderboard', label: 'Board', icon: 'M4 20V10m6 10V4m6 16v-7' },
  { href: '/profile', label: 'You', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 1116 0z' },
  { href: '/admin', label: 'Admin', icon: 'M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z' },
]

export default function BottomNav() {
  const path = usePathname()
  const { isAdmin } = useStore()
  // A tab that always answers "permission denied" is not navigation.
  const tabs = TABS.filter((t) => t.href !== '/admin' || isAdmin)

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
      <div
        className="mx-auto max-w-[480px] border-t"
        style={{ background: C.paper, borderColor: C.line }}
      >
        <div
          className="grid px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map((t) => {
            const active = t.href === '/' ? path === '/' : path.startsWith(t.href)
            return (
              <Link key={t.href} href={t.href} className="flex flex-col items-center gap-1">
                <span
                  className="flex h-9 w-11 items-center justify-center rounded-xl transition-transform duration-200"
                  style={{
                    background: active ? C.navy : 'transparent',
                    transform: active ? 'translate3d(0,-2px,0)' : 'none',
                    boxShadow: active ? '0 4px 10px -3px rgba(18,41,77,0.5)' : 'none',
                  }}
                >
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={active ? C.card : C.muted}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={t.icon} />
                  </svg>
                </span>
                <span
                  className="text-[10px] font-bold"
                  style={{ color: active ? C.navy : C.muted }}
                >
                  {t.label}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
