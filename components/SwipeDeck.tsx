'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

/* Horizontal swipe deck.

   The performance rule: while a finger is down, transform is written
   straight to the DOM node inside a requestAnimationFrame callback.
   React state is never touched mid-drag — a setState per pointermove
   would queue a render on every frame and is exactly how a swipe drops
   below 60fps. State updates once, on release, purely to move the dots. */

interface Props {
  children: ReactNode[]
  gap?: number
  onIndexChange?: (i: number) => void
}

export default function SwipeDeck({ children, gap = 10, onIndexChange }: Props) {
  const count = children.length
  const viewport = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)

  const drag = useRef({ active: false, startX: 0, startY: 0, dx: 0, base: 0, width: 0, locked: false })
  const frame = useRef(0)

  const slideWidth = useCallback(() => (viewport.current?.clientWidth ?? 0) + gap, [gap])

  const settle = useCallback(
    (i: number, animate = true) => {
      const el = track.current
      if (!el) return
      el.style.transition = animate ? 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none'
      el.style.transform = `translate3d(${-i * slideWidth()}px, 0, 0)`
    },
    [slideWidth]
  )

  useEffect(() => {
    settle(index, false)
    const onResize = () => settle(index, false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [index, settle])

  const onPointerDown = (e: React.PointerEvent) => {
    if (count < 2) return
    const el = track.current
    if (!el) return
    drag.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      base: -index * slideWidth(),
      width: slideWidth(),
      locked: false,
    }
    el.style.transition = 'none'
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d.active) return

    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY

    // Direction lock: if the gesture is clearly vertical, hand it back to
    // the page so the deck never fights the scroll.
    if (!d.locked) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        d.active = false
        settle(index)
        return
      }
      if (Math.abs(dx) > 6) {
        d.locked = true
        ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
      }
    }
    if (!d.locked) return

    // Rubber-band at the ends rather than allowing free travel.
    let travel = dx
    const atStart = index === 0 && dx > 0
    const atEnd = index === count - 1 && dx < 0
    if (atStart || atEnd) travel = dx * 0.32
    d.dx = travel

    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const el = track.current
      if (el) el.style.transform = `translate3d(${d.base + travel}px, 0, 0)`
    })
  }

  const endDrag = () => {
    const d = drag.current
    if (!d.active) return
    d.active = false
    if (frame.current) cancelAnimationFrame(frame.current)

    const threshold = Math.min(70, d.width * 0.22)
    let next = index
    if (d.dx <= -threshold) next = Math.min(count - 1, index + 1)
    else if (d.dx >= threshold) next = Math.max(0, index - 1)

    settle(next)
    if (next !== index) {
      setIndex(next)
      onIndexChange?.(next)
    }
  }

  return (
    <div>
      <div
        ref={viewport}
        className="overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div ref={track} className="track flex" style={{ gap }}>
          {children.map((child, i) => (
            <div key={i} className="w-full shrink-0 select-none">
              {child}
            </div>
          ))}
        </div>
      </div>

      {count > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {children.map((_, i) => (
            <button
              key={i}
              aria-label={`Go to card ${i + 1}`}
              onClick={() => {
                setIndex(i)
                settle(i)
                onIndexChange?.(i)
              }}
              className="h-1.5 rounded-full transition-all duration-300"
              style={{
                width: i === index ? 18 : 6,
                background: i === index ? '#1b3d6d' : '#c3b49a',
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}
