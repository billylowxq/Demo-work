'use client'

import { useState } from 'react'
import { C } from './ui'

/* Category chooser.

   Only F&B is live. The other two are shown rather than hidden on
   purpose — they set the expectation that this is a review platform for
   Kuala Lumpur generally, not a food app, which matters for how people
   describe it to other people. But they are honestly labelled as not
   ready rather than teasing a tap that goes nowhere. */

export interface Category {
  id: string
  label: string
  blurb: string
  tone: string
  available: boolean
  count?: string
  art: React.ReactNode
}

const CATEGORIES: Category[] = [
  {
    id: 'fnb',
    label: 'Food & Beverage',
    blurb: 'Restaurants, kopitiams, cafés, hawker stalls',
    tone: C.gold,
    available: true,
    count: '24 venues in KL',
    art: (
      <svg viewBox="0 0 64 64" className="h-full w-full">
        <path d="M14 26h36l-5 24a8 8 0 01-8 6H27a8 8 0 01-8-6z" fill="#fdf9f0" />
        <path d="M14 26h36v5H14z" fill={C.chili} />
        <path d="M18 24c8-5 20-5 28 0z" fill={C.goldSoft} />
        <path d="M40 21l16-10" stroke="#b1743c" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M43 25l16-10" stroke="#c8935a" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M24 18c3-6 9-6 6-13" stroke="#e7dbc2" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity="0.8" />
        <path d="M33 16c3-7 10-7 7-14" stroke="#e7dbc2" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity="0.6" />
      </svg>
    ),
  },
  {
    id: 'services',
    label: 'Services',
    blurb: 'Salons, workshops, clinics, repairs, tradespeople',
    tone: C.blue,
    available: false,
    art: (
      <svg viewBox="0 0 64 64" className="h-full w-full">
        <path d="M22 14l8 8-8 8-8-8z" fill="#fdf9f0" />
        <path d="M26 26l22 22-8 8-22-22z" fill={C.blueSoft} />
        <circle cx="44" cy="20" r="9" fill="none" stroke="#fdf9f0" strokeWidth="4" />
        <path d="M14 46h14v10H14z" fill={C.sand} />
      </svg>
    ),
  },
  {
    id: 'products',
    label: 'Products',
    blurb: 'Electronics, groceries, homeware, local brands',
    tone: C.leaf,
    available: false,
    art: (
      <svg viewBox="0 0 64 64" className="h-full w-full">
        <path d="M12 24h40l-4 30H16z" fill="#fdf9f0" />
        <path d="M12 24h40v6H12z" fill={C.leaf} />
        <path d="M24 24c0-8 3-12 8-12s8 4 8 12" fill="none" stroke="#e7dbc2" strokeWidth="4" />
        <circle cx="26" cy="40" r="3" fill={C.sand} />
        <circle cx="38" cy="40" r="3" fill={C.sand} />
      </svg>
    ),
  },
]

export default function Categories({
  onPick,
  onBack,
}: {
  onPick: (id: string) => void
  onBack?: () => void
}) {
  const [nudged, setNudged] = useState<string | null>(null)

  return (
    <div className="min-h-[100dvh]" style={{ background: C.paper }}>
      <header
        className="paper-grain relative pt-8 pb-9 lg:pt-16 lg:pb-14"
        style={{ background: `linear-gradient(160deg, ${C.ink} 0%, ${C.navy} 100%)` }}
      >
        <div className="wrap">
        {onBack && (
          <button
            onClick={onBack}
            className="relative mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[#cfd9e6]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            Back
          </button>
        )}
        <h1 className="word-in relative text-[26px] font-black leading-tight text-[#fdf9f0] lg:max-w-[16ch] lg:text-[46px]">
          What are you looking for?
        </h1>
        <p
          className="word-in relative mt-2 max-w-[60ch] text-[13px] leading-relaxed text-[#c3d0e2] lg:mt-4 lg:text-[16px]"
          style={{ animationDelay: '110ms' }}
        >
          We are starting with food in Kuala Lumpur and getting it right before opening the rest.
        </p>
        </div>
        <svg viewBox="0 0 390 16" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[-1px] h-4 w-full lg:h-6">
          <path d="M0 10c40-9 74 6 116 1s70-11 108-5 88 12 130 6 36-4 36-4v10H0z" fill={C.paper} />
        </svg>
      </header>

      <div className="wrap space-y-3.5 pt-5 lg:grid lg:grid-cols-3 lg:gap-5 lg:space-y-0 lg:pt-12">
        {CATEGORIES.map((cat, i) => {
          const live = cat.available
          return (
            <button
              key={cat.id}
              onClick={() => (live ? onPick(cat.id) : setNudged(nudged === cat.id ? null : cat.id))}
              className={`rise cut relative w-full overflow-hidden rounded-3xl p-4 text-left transition-transform duration-150 active:scale-[0.98] lg:h-full lg:p-6 ${
                live ? 'lift' : ''
              }`}
              style={{
                background: live ? C.card : '#eee4d0',
                animationDelay: `${i * 110}ms`,
                cursor: live ? 'pointer' : 'default',
              }}
            >
              <span className="absolute inset-y-0 left-0 w-2" style={{ background: cat.tone, opacity: live ? 1 : 0.4 }} />

              <div className="flex items-center gap-3.5 pl-2 lg:flex-col lg:items-start lg:gap-5 lg:pl-3 lg:pt-2">
                <span
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl p-2.5 lg:h-20 lg:w-20 lg:p-3.5"
                  style={{ background: cat.tone, opacity: live ? 1 : 0.35 }}
                >
                  {cat.art}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-[17px] font-black lg:text-[21px]"
                      style={{ color: live ? C.ink : '#9b8f7d' }}
                    >
                      {cat.label}
                    </span>
                    {!live && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide"
                        style={{ background: '#ddd0b6', color: '#8a7c68' }}
                      >
                        Coming soon
                      </span>
                    )}
                  </span>
                  <span
                    className="mt-1 block text-[12px] leading-snug lg:mt-2 lg:text-[14px]"
                    style={{ color: live ? C.muted : '#a2957f' }}
                  >
                    {cat.blurb}
                  </span>
                  {cat.count && (
                    <span className="mt-1.5 block text-[11px] font-bold lg:mt-3 lg:text-[13px]" style={{ color: cat.tone }}>
                      {cat.count} →
                    </span>
                  )}
                </span>
              </div>

              {!live && nudged === cat.id && (
                <p
                  className="rise mt-3 ml-2 rounded-xl px-3 py-2 text-[11px] leading-snug"
                  style={{ background: '#e4d8c0', color: '#7a6c58' }}
                >
                  Not open yet. We would rather have one category people trust than three nobody does —
                  food has to earn that first.
                </p>
              )}
            </button>
          )
        })}
      </div>

      <p className="px-8 pt-6 pb-10 text-center text-[11px] leading-relaxed lg:pt-10 lg:pb-16 lg:text-[12px]" style={{ color: C.muted }}>
        You can change this later from your profile.
      </p>
    </div>
  )
}
