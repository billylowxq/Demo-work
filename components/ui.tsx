'use client'

import { TIERS, tierFor } from '@/lib/scoring'
import type { User } from '@/lib/types'

export const C = {
  ink: '#12294d',
  navy: '#1b3d6d',
  blue: '#3d6fa8',
  blueSoft: '#7ea6cf',
  paper: '#f1e7d3',
  paper2: '#e7dbc2',
  card: '#fdf9f0',
  sand: '#d9c29b',
  gold: '#c08b3e',
  goldSoft: '#e0b877',
  leaf: '#2e7d4f',
  chili: '#c0392b',
  muted: '#7d7060',
  line: '#dccdae',
}

export function TierBadge({ user, size = 'sm' }: { user: User; size?: 'sm' | 'md' }) {
  const tier = tierFor(user.credibility)
  const restricted = user.status !== 'active'
  const color = restricted ? C.chili : tier.accent
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold ${
        size === 'md' ? 'px-3 py-1 text-[11px]' : 'px-2 py-0.5 text-[10px]'
      }`}
      style={{ background: color, color: '#fdf9f0' }}
    >
      {restricted ? 'Restricted' : tier.label}
      {!restricted && <span className="opacity-70">{tier.weight}×</span>}
    </span>
  )
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-px" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i + 1))
        const id = `st${i}-${Math.round(fill * 100)}`
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
            <defs>
              <linearGradient id={id}>
                <stop offset={`${fill * 100}%`} stopColor={C.gold} />
                <stop offset={`${fill * 100}%`} stopColor="#d8cbb2" />
              </linearGradient>
            </defs>
            <path
              d="M12 2.5l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.35l-5.81 3.05 1.11-6.47-4.7-4.58 6.5-.95z"
              fill={`url(#${id})`}
            />
          </svg>
        )
      })}
    </span>
  )
}

export function scoreColor(score: number) {
  return score >= 4.2 ? C.leaf : score >= 3.5 ? C.gold : score > 0 ? C.chili : '#b4a68e'
}

/** Score shown as a stack of cut-paper bars rather than a ring — closer to
 *  the layered-stock language, and legible at a glance on a small card. */
export function ScoreBlock({
  score,
  confident,
  size = 'sm',
}: {
  score: number
  confident: boolean
  size?: 'sm' | 'lg'
}) {
  const safe = scoreColor(score)
  const big = size === 'lg'
  const filled = Math.round((Math.max(0, Math.min(5, score)) / 5) * 5)

  return (
    <div
      className={`cut relative flex shrink-0 flex-col items-center justify-center rounded-2xl ${
        big ? 'h-[86px] w-[76px]' : 'h-[62px] w-[54px]'
      }`}
      style={{ background: C.card }}
    >
      <span
        className={`font-extrabold leading-none ${big ? 'text-2xl' : 'text-lg'}`}
        style={{ color: safe }}
      >
        {score > 0 ? score.toFixed(1) : '—'}
      </span>
      <span className="mt-1 flex gap-[2px]">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="rounded-full"
            style={{
              width: big ? 7 : 5,
              height: 3,
              background: i < filled ? safe : '#ddd0b6',
            }}
          />
        ))}
      </span>
      {!confident && score > 0 && (
        <span
          className={`mt-1 uppercase tracking-wide ${big ? 'text-[8px]' : 'text-[7px]'}`}
          style={{ color: C.muted }}
        >
          {big ? 'provisional' : 'prov.'}
        </span>
      )}
    </div>
  )
}

export function TierLegend() {
  return (
    <div className="space-y-1.5">
      {TIERS.map((t) => (
        <div key={t.id} className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: t.accent }} />
            <span className="font-medium" style={{ color: C.ink }}>
              {t.label}
            </span>
          </span>
          <span style={{ color: C.muted }}>
            {t.min}+ pts ·{' '}
            <strong style={{ color: C.ink }}>{t.weight}×</strong>
          </span>
        </div>
      ))}
    </div>
  )
}

/** Navy masthead used at the top of the secondary screens. */
export function Crest({
  title,
  subtitle,
  right,
}: {
  title: string
  subtitle?: string
  right?: React.ReactNode
}) {
  return (
    <header
      className="paper-grain relative overflow-hidden pt-7 pb-6 lg:pt-11 lg:pb-10"
      style={{ background: `linear-gradient(160deg, ${C.ink} 0%, ${C.navy} 70%, ${C.blue} 140%)` }}
    >
      <div className="wrap relative flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#fdf9f0] lg:text-[36px]">{title}</h1>
          {subtitle && <p className="mt-1 text-[13px] text-[#cfd9e6] lg:mt-2 lg:text-[15px]">{subtitle}</p>}
        </div>
        {right}
      </div>
      {/* torn paper edge */}
      <svg
        viewBox="0 0 390 16"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-[-1px] h-4 w-full lg:h-6"
      >
        <path d="M0 10c40-9 74 6 116 1s70-11 108-5 88 12 130 6 36-4 36-4v10H0z" fill={C.paper} />
      </svg>
    </header>
  )
}

export function Skeleton({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`skeleton ${className}`} style={style} />
}

export function CardSkeleton() {
  return (
    <div className="cut flex items-center gap-3 rounded-2xl p-3" style={{ background: C.card }}>
      <Skeleton style={{ width: 54, height: 62, borderRadius: 16 }} />
      <div className="flex-1 space-y-2">
        <Skeleton style={{ height: 13, width: '65%' }} />
        <Skeleton style={{ height: 10, width: '45%' }} />
        <Skeleton style={{ height: 10, width: '30%' }} />
      </div>
    </div>
  )
}
