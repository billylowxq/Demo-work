'use client'

import { useRef, useState, type ReactNode } from 'react'

/* Swipe a review right to upvote, left to downvote.

   Same discipline as SwipeDeck: transform is written directly to the
   node during the gesture inside rAF, and React only re-renders once
   the finger lifts. The backdrop hint is also transform/opacity only. */

interface Props {
  children: ReactNode
  onUpvote: () => void
  onDownvote: () => void
  canUpvote: boolean
  canDownvote: boolean
  disabledReason?: string
}

const TRIGGER = 78
const MAX = 116

export default function SwipeToVote({
  children,
  onUpvote,
  onDownvote,
  canUpvote,
  canDownvote,
  disabledReason,
}: Props) {
  const card = useRef<HTMLDivElement>(null)
  const hint = useRef<HTMLDivElement>(null)
  const drag = useRef({ active: false, startX: 0, startY: 0, dx: 0, locked: false })
  const frame = useRef(0)
  const [flash, setFlash] = useState<'up' | 'down' | null>(null)

  const paint = (dx: number) => {
    const el = card.current
    const h = hint.current
    if (!el) return
    el.style.transform = `translate3d(${dx}px, 0, 0)`
    if (h) {
      const t = Math.min(1, Math.abs(dx) / TRIGGER)
      h.style.opacity = String(t)
      h.style.transform = `scale3d(${0.8 + t * 0.2}, ${0.8 + t * 0.2}, 1)`
    }
  }

  const reset = (animate = true) => {
    const el = card.current
    const h = hint.current
    if (el) {
      el.style.transition = animate ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none'
      el.style.transform = 'translate3d(0, 0, 0)'
    }
    if (h) {
      h.style.transition = animate ? 'opacity 220ms ease' : 'none'
      h.style.opacity = '0'
    }
  }

  const onPointerDown = (e: React.PointerEvent) => {
    const el = card.current
    if (!el) return
    drag.current = { active: true, startX: e.clientX, startY: e.clientY, dx: 0, locked: false }
    el.style.transition = 'none'
    const h = hint.current
    if (h) h.style.transition = 'none'
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d.active) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY

    if (!d.locked) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        d.active = false
        reset()
        return
      }
      if (Math.abs(dx) > 6) {
        d.locked = true
        ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
      }
    }
    if (!d.locked) return

    // Block the direction the user is not allowed to swipe, but still
    // give a little travel so the gesture feels acknowledged.
    const blocked = (dx > 0 && !canUpvote) || (dx < 0 && !canDownvote)
    const damped = blocked ? dx * 0.18 : Math.sign(dx) * Math.min(MAX, Math.abs(dx))
    d.dx = damped

    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => paint(damped))
  }

  const endDrag = () => {
    const d = drag.current
    if (!d.active) return
    d.active = false
    if (frame.current) cancelAnimationFrame(frame.current)

    if (d.dx >= TRIGGER && canUpvote) {
      onUpvote()
      setFlash('up')
      setTimeout(() => setFlash(null), 500)
    } else if (d.dx <= -TRIGGER && canDownvote) {
      onDownvote()
      setFlash('down')
      setTimeout(() => setFlash(null), 500)
    }
    reset()
  }

  const dir = flash

  return (
    <div className="relative">
      {/* backdrop revealed behind the card */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-between rounded-2xl px-6"
        style={{
          background:
            'linear-gradient(90deg, rgba(192,57,43,0.16) 0%, rgba(192,57,43,0) 35%, rgba(46,125,79,0) 65%, rgba(46,125,79,0.18) 100%)',
        }}
      >
        <span className="text-lg font-bold text-[#c0392b]">▼</span>
        <span className="text-lg font-bold text-[#2e7d4f]">▲</span>
      </div>

      <div
        ref={hint}
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        style={{ opacity: 0, willChange: 'transform, opacity' }}
      >
        <span className="rounded-full bg-[#12294d] px-3 py-1 text-[11px] font-bold text-[#f1e7d3]">
          {disabledReason ?? 'release to vote'}
        </span>
      </div>

      <div
        ref={card}
        className="swipe-layer relative z-20"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {children}
      </div>

      {dir && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <span
            className="pop-in rounded-full px-3 py-1 text-xs font-bold text-white"
            style={{ background: dir === 'up' ? '#2e7d4f' : '#c0392b' }}
          >
            {dir === 'up' ? '▲ upvoted' : '▼ downvoted'}
          </span>
        </div>
      )}
    </div>
  )
}
