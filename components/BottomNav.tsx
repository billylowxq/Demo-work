'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/', label: 'Discover', icon: 'M3 11l9-8 9 8v9a2 2 0 01-2 2h-4v-6H9v6H5a2 2 0 01-2-2z' },
  { href: '/leaderboard', label: 'Board', icon: 'M4 20V10m6 10V4m6 16v-7' },
  { href: '/profile', label: 'You', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 1116 0z' },
  { href: '/admin', label: 'Admin', icon: 'M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z' },
]

export default function BottomNav() {
  const path = usePathname()

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40">
      <div className="mx-auto max-w-[480px] border-t border-[#332c25] bg-[#16130f]/95 backdrop-blur">
        <div className="grid grid-cols-4 pb-[env(safe-area-inset-bottom)]">
          {TABS.map((t) => {
            const active = t.href === '/' ? path === '/' : path.startsWith(t.href)
            return (
              <Link
                key={t.href}
                href={t.href}
                className="flex flex-col items-center gap-1 py-2.5 transition-colors"
                style={{ color: active ? '#f5a524' : '#a6998a' }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d={t.icon} />
                </svg>
                <span className="text-[10px] font-medium">{t.label}</span>
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
