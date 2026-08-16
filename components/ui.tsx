'use client'

import { TIERS, tierFor } from '@/lib/scoring'
import type { User } from '@/lib/types'

export function TierBadge({ user, size = 'sm' }: { user: User; size?: 'sm' | 'md' }) {
  const tier = tierFor(user.credibility)
  const restricted = user.status !== 'active'
  const color = restricted ? '#ef4444' : tier.accent
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold ${
        size === 'md' ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-[10px]'
      }`}
      style={{ background: `${color}1f`, color, border: `1px solid ${color}44` }}
    >
      {restricted ? 'Restricted' : tier.label}
      {!restricted && <span className="opacity-60">·{tier.weight}×</span>}
    </span>
  )
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-px" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i + 1))
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
            <defs>
              <linearGradient id={`s${i}-${Math.round(fill * 100)}`}>
                <stop offset={`${fill * 100}%`} stopColor="#f5a524" />
                <stop offset={`${fill * 100}%`} stopColor="#3b332b" />
              </linearGradient>
            </defs>
            <path
              d="M12 2.5l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.35l-5.81 3.05 1.11-6.47-4.7-4.58 6.5-.95z"
              fill={`url(#s${i}-${Math.round(fill * 100)})`}
            />
          </svg>
        )
      })}
    </span>
  )
}

export function ScoreDial({
  score,
  confident,
  size = 74,
}: {
  score: number
  confident: boolean
  size?: number
}) {
  const pct = Math.max(0, Math.min(1, score / 5))
  const r = size / 2 - 5
  const circ = 2 * Math.PI * r
  const color = score >= 4.2 ? '#34d399' : score >= 3.5 ? '#f5a524' : score > 0 ? '#ef4444' : '#4b4239'

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#2b2520" strokeWidth={5} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 500ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold leading-none" style={{ color }}>
          {score > 0 ? score.toFixed(1) : '—'}
        </span>
        {/* The word only fits on the large dial; on compact cards a dot
            carries the same meaning without overflowing the ring. */}
        {!confident && score > 0 &&
          (size >= 74 ? (
            <span className="text-[8px] uppercase tracking-wide text-[#a6998a]">provisional</span>
          ) : (
            <span
              className="mt-0.5 h-1 w-1 rounded-full bg-[#a6998a]"
              title="Provisional — not enough weighted reviews yet"
            />
          ))}
      </div>
    </div>
  )
}

export function TierLegend() {
  return (
    <div className="space-y-1.5">
      {TIERS.map((t) => (
        <div key={t.id} className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: t.accent }} />
            <span className="text-[#f5efe6]">{t.label}</span>
          </span>
          <span className="text-[#a6998a]">
            {t.min}+ pts · <span className="text-[#f5efe6]">{t.weight}×</span> weight
          </span>
        </div>
      ))}
    </div>
  )
}

export function Header({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="px-5 pt-6 pb-3">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-[#a6998a]">{subtitle}</p>}
    </header>
  )
}
