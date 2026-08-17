'use client'

import type { ReactNode } from 'react'
import { useStore } from '@/lib/store'
import Welcome from './Welcome'
import Categories from './Categories'
import { C } from './ui'

/* First-run flow: welcome → category → the app.

   Implemented as a wrapper rather than routes so it works identically in
   the Next build and the single-file demo bundle, and so a returning
   user never sees a flash of the welcome screen before the redirect. */

export default function Gate({ children }: { children: ReactNode }) {
  const { ready, onboarded, category, completeWelcome, setCategory } = useStore()

  // Hold the splash until persisted state has been read, otherwise a
  // returning user gets a flash of the intro on every load.
  if (!ready) return <Splash />

  if (!onboarded) {
    return (
      <Welcome
        onContinue={completeWelcome}
        onSignIn={() => {
          completeWelcome()
          if (typeof window !== 'undefined') {
            // The demo build routes on the hash; the deployed app does not.
            if (window.location.hash) window.location.hash = '/auth'
            else window.location.href = '/auth'
          }
        }}
      />
    )
  }

  if (!category) return <Categories onPick={setCategory} />

  return <>{children}</>
}

function Splash() {
  return (
    <div
      className="flex min-h-[100dvh] flex-col items-center justify-center"
      style={{ background: `linear-gradient(165deg, #0d1f3c 0%, ${C.ink} 60%, ${C.navy} 100%)` }}
    >
      <span
        className="pop-in flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-black"
        style={{ background: C.gold, color: '#fffdf8' }}
      >
        ✓
      </span>
      <span className="mt-4 text-sm font-bold tracking-wide text-[#fdf9f0]">The Honest App</span>
      <span className="mt-6 h-1 w-24 overflow-hidden rounded-full" style={{ background: 'rgba(255,255,255,0.14)' }}>
        <span className="skeleton block h-full w-full" style={{ background: 'transparent' }} />
      </span>
    </div>
  )
}
