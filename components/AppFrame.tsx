'use client'

import type { ReactNode } from 'react'
import SideNav from './SideNav'
import BottomNav from './BottomNav'
import AuthPrompt from './AuthPrompt'

/* One frame, two navigation models.

   Both are always in the DOM and CSS decides which one is real, rather
   than measuring the window in JS and picking. Measuring means the
   server renders one thing and the client corrects it a frame later,
   which is a visible flash on first paint and a hydration mismatch in
   Next. A media query has neither problem. */

export default function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className="app-frame">
      <SideNav />
      <div className="shell pb-24 lg:pb-0">{children}</div>
      <BottomNav />
      <AuthPrompt />
    </div>
  )
}
