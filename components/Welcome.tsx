'use client'

import { useState } from 'react'
import { C } from './ui'

/* Welcome / sign-in screen.

   The intro is a sequence of cut-paper layers assembling, timed with CSS
   animation delays rather than JS timers — the whole thing runs on the
   compositor, so it cannot stutter behind a slow first paint. */

export default function Welcome({
  onContinue,
  onSignIn,
}: {
  onContinue: () => void
  onSignIn?: () => void
}) {
  const [leaving, setLeaving] = useState(false)

  const go = (fn: () => void) => {
    setLeaving(true)
    setTimeout(fn, 260)
  }

  return (
    <div
      className="relative flex min-h-[100dvh] flex-col overflow-hidden"
      style={{
        background: `linear-gradient(165deg, #0d1f3c 0%, ${C.ink} 45%, ${C.navy} 100%)`,
        opacity: leaving ? 0 : 1,
        transform: leaving ? 'scale3d(1.03, 1.03, 1)' : 'none',
        transition: 'opacity 260ms ease, transform 260ms ease',
      }}
    >
      {/* ---- layered paper backdrop ----
           Sits above the button zone rather than behind it. Overlapping
           them meant either the ridges were buried under a scrim or the
           buttons were unreadable over the green layer. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[19%] h-[34%]">
        <svg viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" className="h-full w-full">
          <defs>
            <filter id="w-soft" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#050d1c" floodOpacity="0.4" />
            </filter>
          </defs>

          <g className="layer-up" style={{ animationDelay: '120ms' }}>
            {/* skyline */}
            <g fill="#0e2247">
              <path d="M14 116h30v50H14z" />
              <path d="M50 96h22v70H50z" />
              <path d="M78 128h34v38H78z" />
              <path d="M120 60l3 30h-6z" />
              <path d="M112 90h22l-4 14h-14z" />
              <path d="M118 104h10v62h-10z" />
              <path d="M168 30l2 14h-4z" />
              <path d="M162 44h14v16h-14z" />
              <path d="M158 60h22v20h-22z" />
              <path d="M154 80h30v86h-30z" />
              <path d="M216 30l2 14h-4z" />
              <path d="M210 44h14v16h-14z" />
              <path d="M206 60h22v20h-22z" />
              <path d="M202 80h30v86h-30z" />
              <path d="M184 98h18v7h-18z" />
              <path d="M244 110h26v56h-26z" />
              <path d="M276 132h22v34h-22z" />
              <path d="M304 100h30v66h-30z" />
              <path d="M340 126h40v40h-40z" />
            </g>
            <g fill={C.goldSoft} opacity="0.7">
              <rect x="160" y="94" width="3" height="5" />
              <rect x="172" y="118" width="3" height="5" />
              <rect x="208" y="104" width="3" height="5" />
              <rect x="220" y="132" width="3" height="5" />
              <rect x="252" y="126" width="3" height="5" />
              <rect x="314" y="118" width="3" height="5" />
              <rect x="56" y="112" width="3" height="5" />
            </g>
          </g>

          <path
            className="layer-up"
            style={{ animationDelay: '260ms' }}
            d="M0 166c48-16 88 8 134-2s76-22 122-10 92 28 134 16v130H0z"
            fill={C.blue}
            filter="url(#w-soft)"
          />
          <path
            className="layer-up"
            style={{ animationDelay: '380ms' }}
            d="M0 196c54-14 92 10 142 2s80-18 128-8 84 20 120 10v100H0z"
            fill={C.sand}
            filter="url(#w-soft)"
          />
          <path
            className="layer-up"
            style={{ animationDelay: '480ms' }}
            d="M0 232c62-12 100 8 156 0s88-14 132-6 66 12 102 8v66H0z"
            fill={C.leaf}
            opacity="0.95"
          />
        </svg>
      </div>

      {/* ---- steam rising from behind the ridge ---- */}
      <div className="pointer-events-none absolute bottom-[38%] left-1/2 -translate-x-1/2">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="steam absolute block rounded-full"
            style={{
              width: 5,
              height: 26,
              left: i * 15 - 15,
              background: 'linear-gradient(180deg, rgba(241,231,211,0.55), transparent)',
              animationDelay: `${i * 900}ms`,
            }}
          />
        ))}
      </div>

      {/* ---- wordmark ---- */}
      <div className="relative flex flex-1 flex-col justify-center px-7">
        <div className="flex items-center gap-2">
          <span
            className="stamp inline-flex h-11 w-11 items-center justify-center rounded-xl text-lg font-black"
            style={{ background: C.gold, color: '#fffdf8', animationDelay: '520ms' }}
          >
            ✓
          </span>
          <span
            className="word-in text-[11px] font-bold uppercase tracking-[0.22em]"
            style={{ color: C.goldSoft, animationDelay: '640ms' }}
          >
            Kuala Lumpur
          </span>
        </div>

        <h1 className="mt-4 text-[42px] font-black leading-[0.98] tracking-tight text-[#fdf9f0]">
          <span className="word-in block" style={{ animationDelay: '180ms' }}>The</span>
          <span className="word-in block" style={{ color: C.goldSoft, animationDelay: '300ms' }}>
            Honest
          </span>
          <span className="word-in block" style={{ animationDelay: '420ms' }}>App</span>
        </h1>

        <p
          className="word-in mt-4 max-w-[300px] text-[15px] leading-relaxed text-[#c3d0e2]"
          style={{ animationDelay: '760ms' }}
        >
          Reviews from people who actually turned up — scored by who is talking, not just how many.
        </p>

        <ul className="mt-6 space-y-2.5">
          {[
            ['Every review passes an audit', 'Generated and paid text does not publish.'],
            ['Credibility is earned and visible', 'A trusted reviewer moves the score more.'],
            ['No sponsored placements', 'Nobody can buy their way up the list.'],
          ].map(([title, sub], i) => (
            <li
              key={title}
              className="word-in flex items-start gap-2.5"
              style={{ animationDelay: `${880 + i * 110}ms` }}
            >
              <span
                className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black"
                style={{ background: 'rgba(224,184,119,0.18)', color: C.goldSoft }}
              >
                ✓
              </span>
              <span>
                <span className="block text-[13px] font-bold text-[#fdf9f0]">{title}</span>
                <span className="block text-[11px] text-[#93a6c0]">{sub}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* ---- actions ----
           The paper ridges run behind this area, so a scrim keeps the
           buttons legible instead of letting the green layer bleed
           through the translucent secondary button. */}
      <div
        className="relative px-7 pt-10 pb-[max(28px,env(safe-area-inset-bottom))]"
        style={{
          background: 'linear-gradient(to top, rgba(8,18,36,0.96) 62%, rgba(8,18,36,0.6) 88%, transparent)',
        }}
      >
        <button
          onClick={() => go(onContinue)}
          className="sheen cut-lift relative w-full overflow-hidden rounded-2xl py-4 text-[15px] font-black transition-transform duration-150 active:scale-[0.98]"
          style={{ background: C.gold, color: '#fffdf8', animationDelay: '1200ms' }}
        >
          Get started
        </button>

        <button
          onClick={() => go(onSignIn ?? onContinue)}
          className="word-in mt-2.5 w-full rounded-2xl py-3.5 text-[14px] font-bold"
          style={{
            background: 'rgba(253,249,240,0.1)',
            color: '#e8eef6',
            animationDelay: '1300ms',
          }}
        >
          I already have an account
        </button>

        <p
          className="word-in mt-4 text-center text-[10px] leading-relaxed text-[#7f93b0]"
          style={{ animationDelay: '1400ms' }}
        >
          Browsing is open to everyone. Writing a review needs a verified account.
        </p>
      </div>
    </div>
  )
}
