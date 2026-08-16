'use client'

import { useState } from 'react'
import { C } from './ui'

/* Welcome / sign-in screen.

   The intro is a sequence of cut-paper layers assembling, timed with CSS
   animation delays rather than JS timers — the whole thing runs on the
   compositor, so it cannot stutter behind a slow first paint.

   Two compositions share one set of markup. On a phone the skyline is a
   band across the bottom with the copy stacked above it. On a desktop
   that band would be a 1400px-wide strip with the text stranded in the
   top-left corner, so the screen splits: copy and actions on the left,
   the paper landscape given its own panel on the right. The wrapper
   below uses `display: contents` under 1024px, so the phone layout is
   byte-for-byte the one that was signed off. */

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
      className="relative flex min-h-[100dvh] flex-col overflow-hidden lg:grid lg:grid-cols-2 lg:items-stretch"
      style={{
        background: `linear-gradient(165deg, #0d1f3c 0%, ${C.ink} 45%, ${C.navy} 100%)`,
        opacity: leaving ? 0 : 1,
        transform: leaving ? 'scale3d(1.03, 1.03, 1)' : 'none',
        transition: 'opacity 260ms ease, transform 260ms ease',
      }}
    >
      {/* ---- layered paper backdrop, phone ----
           Sits above the button zone rather than behind it. Overlapping
           them meant either the ridges were buried under a scrim or the
           buttons were unreadable over the green layer. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[19%] h-[34%] lg:hidden">
        <Skyline fit="xMidYMax slice" uid="sm" />
      </div>

      {/* ---- steam rising from behind the ridge, phone ---- */}
      <div className="pointer-events-none absolute bottom-[38%] left-1/2 -translate-x-1/2 lg:hidden">
        <Steam />
      </div>

      {/* ---- copy column ---- */}
      <div className="contents lg:col-start-1 lg:row-start-1 lg:flex lg:min-h-[100dvh] lg:flex-col lg:justify-center lg:px-16 lg:py-14">
        {/* ---- wordmark ---- */}
        <div className="relative flex flex-1 flex-col justify-center px-7 lg:max-w-[560px] lg:flex-none lg:px-0">
          <div className="flex items-center gap-2">
            <span
              className="stamp inline-flex h-11 w-11 items-center justify-center rounded-xl text-lg font-black lg:h-14 lg:w-14 lg:text-2xl"
              style={{ background: C.gold, color: '#fffdf8', animationDelay: '520ms' }}
            >
              ✓
            </span>
            <span
              className="word-in text-[11px] font-bold uppercase tracking-[0.22em] lg:text-[13px]"
              style={{ color: C.goldSoft, animationDelay: '640ms' }}
            >
              Kuala Lumpur
            </span>
          </div>

          <h1 className="mt-4 text-[42px] font-black leading-[0.98] tracking-tight text-[#fdf9f0] lg:mt-7 lg:text-[68px]">
            <span className="word-in block" style={{ animationDelay: '180ms' }}>The</span>
            <span className="word-in block" style={{ color: C.goldSoft, animationDelay: '300ms' }}>
              Honest
            </span>
            <span className="word-in block" style={{ animationDelay: '420ms' }}>App</span>
          </h1>

          <p
            className="word-in mt-4 max-w-[300px] text-[15px] leading-relaxed text-[#c3d0e2] lg:mt-6 lg:max-w-[460px] lg:text-[18px]"
            style={{ animationDelay: '760ms' }}
          >
            Reviews from people who actually turned up — scored by who is talking, not just how many.
          </p>

          <ul className="mt-6 space-y-2.5 lg:mt-9 lg:space-y-4">
            {[
              ['Every review passes an audit', 'Generated and paid text does not publish.'],
              ['Credibility is earned and visible', 'A trusted reviewer moves the score more.'],
              ['No sponsored placements', 'Nobody can buy their way up the list.'],
            ].map(([title, sub], i) => (
              <li
                key={title}
                className="word-in flex items-start gap-2.5 lg:gap-3.5"
                style={{ animationDelay: `${880 + i * 110}ms` }}
              >
                <span
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black lg:h-7 lg:w-7 lg:text-[13px]"
                  style={{ background: 'rgba(224,184,119,0.18)', color: C.goldSoft }}
                >
                  ✓
                </span>
                <span>
                  <span className="block text-[13px] font-bold text-[#fdf9f0] lg:text-[16px]">{title}</span>
                  <span className="block text-[11px] text-[#93a6c0] lg:text-[14px]">{sub}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* ---- actions ----
             On the phone the paper ridges run behind this area, so a scrim
             keeps the buttons legible instead of letting the green layer
             bleed through the translucent secondary button. On desktop the
             art is in the other column and there is nothing to scrim. */}
        <div className="relative px-7 pt-10 pb-[max(28px,env(safe-area-inset-bottom))] lg:px-0 lg:pt-11 lg:pb-0">
          <div
            className="pointer-events-none absolute inset-0 lg:hidden"
            style={{
              background:
                'linear-gradient(to top, rgba(8,18,36,0.96) 62%, rgba(8,18,36,0.6) 88%, transparent)',
            }}
          />

          <div className="relative lg:max-w-[420px]">
            <button
              onClick={() => go(onContinue)}
              className="sheen cut-lift lift relative w-full cursor-pointer overflow-hidden rounded-2xl py-4 text-[15px] font-black transition-transform duration-150 active:scale-[0.98] lg:py-5 lg:text-[17px]"
              style={{ background: C.gold, color: '#fffdf8', animationDelay: '1200ms' }}
            >
              Get started
            </button>

            <button
              onClick={() => go(onSignIn ?? onContinue)}
              className="word-in mt-2.5 w-full cursor-pointer rounded-2xl py-3.5 text-[14px] font-bold lg:mt-3 lg:py-4 lg:text-[15px]"
              style={{
                background: 'rgba(253,249,240,0.1)',
                color: '#e8eef6',
                animationDelay: '1300ms',
              }}
            >
              I already have an account
            </button>

            <p
              className="word-in mt-4 text-center text-[10px] leading-relaxed text-[#7f93b0] lg:mt-5 lg:text-left lg:text-[12px]"
              style={{ animationDelay: '1400ms' }}
            >
              Browsing is open to everyone. Writing a review needs a verified account.
            </p>
          </div>
        </div>
      </div>

      {/* ---- art panel, desktop only ----
           Its own column, so the landscape is shown whole and anchored to
           the floor rather than cropped to a letterbox strip. The faint
           tint and hairline make the vertical edge read as a deliberate
           panel rather than as the artwork being sliced off. */}
      <div
        className="pointer-events-none relative hidden lg:col-start-2 lg:row-start-1 lg:block"
        style={{
          background: 'linear-gradient(200deg, rgba(255,255,255,0.05), rgba(255,255,255,0) 60%)',
          boxShadow: 'inset 1px 0 0 rgba(253,249,240,0.08)',
        }}
      >
        <div className="absolute inset-x-0 bottom-0 h-[74%]">
          <Skyline fit="xMidYMax meet" uid="lg" />
        </div>
        <div className="absolute bottom-[30%] left-1/2 -translate-x-1/2">
          <Steam />
        </div>

        {/* One venue card, so the panel shows the product rather than
            only the mood. Static on purpose — this screen runs before the
            store is read, and it should never wait on data. */}
        <SampleCard />
      </div>
    </div>
  )
}

/* The same drawing, mounted twice with different fitting rules — `slice`
   crops it to a band on the phone, `meet` shows all of it in the desktop
   panel. preserveAspectRatio is an attribute, not a style, so this cannot
   be done with a media query on one node. */
function Skyline({ fit, uid }: { fit: string; uid: string }) {
  return (
    <svg viewBox="0 0 390 300" preserveAspectRatio={fit} className="h-full w-full">
      <defs>
        <filter id={`w-soft-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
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
        filter={`url(#w-soft-${uid})`}
      />
      <path
        className="layer-up"
        style={{ animationDelay: '380ms' }}
        d="M0 196c54-14 92 10 142 2s80-18 128-8 84 20 120 10v100H0z"
        fill={C.sand}
        filter={`url(#w-soft-${uid})`}
      />
      <path
        className="layer-up"
        style={{ animationDelay: '480ms' }}
        d="M0 232c62-12 100 8 156 0s88-14 132-6 66 12 102 8v66H0z"
        fill={C.leaf}
        opacity="0.95"
      />
    </svg>
  )
}

function SampleCard() {
  return (
    <div
      className="layer-up absolute left-1/2 top-[16%] w-[330px] -translate-x-1/2"
      style={{ animationDelay: '900ms' }}
    >
      <div
        className="cut-lift rounded-2xl p-4"
        style={{ background: C.card, transform: 'rotate(-1.6deg)' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="cut flex h-[62px] w-[54px] shrink-0 flex-col items-center justify-center rounded-2xl"
            style={{ background: '#fdf9f0' }}
          >
            <span className="text-lg font-extrabold leading-none" style={{ color: C.leaf }}>
              4.4
            </span>
            <span className="mt-1 flex gap-[2px]">
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="rounded-full"
                  style={{ width: 5, height: 3, background: i < 4 ? C.leaf : '#ddd0b6' }}
                />
              ))}
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold" style={{ color: C.ink }}>
              Yut Kee Restaurant
            </p>
            <p className="mt-0.5 text-[12px]" style={{ color: C.muted }}>
              Hainanese · Chow Kit
            </p>
            <span
              className="mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{ background: 'rgba(46,125,79,0.14)', color: C.leaf }}
            >
              Honest Elite · 3× weight
            </span>
          </div>
        </div>
        <p className="mt-3 text-[12px] leading-relaxed" style={{ color: '#2c3e5c' }}>
          &ldquo;Queued 20 minutes on a Saturday. Roti babi at RM16, still the version everything
          else gets judged against.&rdquo;
        </p>
      </div>
    </div>
  )
}

function Steam() {
  return (
    <>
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
    </>
  )
}
