'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useStore } from '@/lib/store'
import { C } from './ui'

/* The sign-in nudge.
 *
 * Guests get the whole product to read. The controls that need an account
 * stay live rather than greyed out, and this appears when one is used —
 * a disabled button explains nothing, and the reason someone should make
 * an account is best given at the moment they wanted to do something.
 *
 * Deliberately not a native dialog: window.confirm blocks the page,
 * cannot be styled, and cannot say why. */

export default function AuthPrompt() {
  const { authPrompt, dismissAuthPrompt } = useStore()

  useEffect(() => {
    if (!authPrompt) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismissAuthPrompt()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [authPrompt, dismissAuthPrompt])

  if (!authPrompt) return null

  const next = encodeURIComponent(authPrompt.returnTo)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center">
      <button
        aria-label="Dismiss"
        onClick={dismissAuthPrompt}
        className="absolute inset-0 cursor-default"
        style={{ background: 'rgba(8,18,36,0.55)' }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sign in required"
        className="rise relative w-full max-w-[440px] rounded-t-3xl p-5 pb-[max(20px,env(safe-area-inset-bottom))] lg:rounded-3xl lg:pb-6"
        style={{ background: C.card }}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg font-black"
            style={{ background: C.gold, color: '#fffdf8' }}
          >
            ✓
          </span>
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold leading-tight" style={{ color: C.ink }}>
              Sign in to {authPrompt.intent}
            </h2>
            <p className="mt-1.5 text-[12px] leading-relaxed" style={{ color: C.muted }}>
              Reading is open to everyone. Writing and voting need a verified account — that is what
              stops a hundred fresh accounts deciding which restaurant is best.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <Link
            href={`/auth?tab=register&next=${next}`}
            onClick={dismissAuthPrompt}
            className="lift cut-lift block rounded-2xl py-3.5 text-center text-sm font-extrabold"
            style={{ background: C.gold, color: '#fffdf8' }}
          >
            Create an account
          </Link>
          <Link
            href={`/auth?tab=signin&next=${next}`}
            onClick={dismissAuthPrompt}
            className="cut tint block rounded-2xl py-3 text-center text-sm font-bold"
            style={{ background: C.paper2, color: C.navy }}
          >
            I already have one
          </Link>
          <button
            onClick={dismissAuthPrompt}
            className="w-full cursor-pointer py-2 text-center text-[12px] font-semibold"
            style={{ color: C.muted }}
          >
            Keep browsing
          </button>
        </div>
      </div>
    </div>
  )
}
