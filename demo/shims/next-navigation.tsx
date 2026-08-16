'use client'

/* Stand-ins for next/navigation, backed by the URL hash.

   Only exists for the single-file demo build. The real app keeps using
   Next's router untouched — these are swapped in at bundle time via an
   esbuild alias, so no application code had to be changed to ship a
   standalone preview. */

import { useEffect, useState } from 'react'

export function currentPath() {
  const h = typeof window === 'undefined' ? '' : window.location.hash.replace(/^#/, '')
  return h || '/'
}

const listeners = new Set<() => void>()

export function navigate(to: string) {
  window.location.hash = to
  window.scrollTo({ top: 0 })
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    listeners.forEach((l) => l())
    window.scrollTo({ top: 0 })
  })
}

export function usePathname() {
  const [path, setPath] = useState(currentPath())
  useEffect(() => {
    const update = () => setPath(currentPath())
    listeners.add(update)
    return () => {
      listeners.delete(update)
    }
  }, [])
  return path
}

export function useRouter() {
  return {
    push: (to: string) => navigate(to),
    replace: (to: string) => navigate(to),
    back: () => window.history.back(),
    forward: () => window.history.forward(),
    refresh: () => {},
    prefetch: () => {},
  }
}

export function useSearchParams() {
  return new URLSearchParams()
}
