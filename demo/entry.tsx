'use client'

import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import { StoreProvider } from '@/lib/store'
import BottomNav from '@/components/BottomNav'
import Gate from '@/components/Gate'
import { usePathname } from './shims/next-navigation'

import Discover from '@/app/page'
import PlacePage from '@/app/place/[id]/page'
import WriteReview from '@/app/write/[placeId]/page'
import Leaderboard from '@/app/leaderboard/page'
import Profile from '@/app/profile/page'
import Admin from '@/app/admin/page'
import Auth from '@/app/auth/page'

/* Single-file demo shell.

   The page components are imported unmodified from the real app — the
   only substitutions are next/link and next/navigation, aliased at build
   time. That means what you click here is the same code that deploys,
   not a mock-up of it. */

/* The page components take `params` as a Promise, matching Next 15+.
   React's `use()` rejects a promise created fresh during render — it has
   no way to resolve the same suspension twice — so each route's promise
   is created once and reused. */
const paramsCache = new Map<string, Promise<Record<string, string>>>()

function cachedParams<T extends Record<string, string>>(key: string, value: T): Promise<T> {
  if (!paramsCache.has(key)) paramsCache.set(key, Promise.resolve(value))
  return paramsCache.get(key) as Promise<T>
}

function Router() {
  const path = usePathname()

  if (path.startsWith('/place/')) {
    const id = path.split('/')[2]
    return <PlacePage params={cachedParams(`place:${id}`, { id })} />
  }
  if (path.startsWith('/write/')) {
    const placeId = path.split('/')[2]
    return <WriteReview params={cachedParams(`write:${placeId}`, { placeId })} />
  }
  if (path.startsWith('/leaderboard')) return <Leaderboard />
  if (path.startsWith('/profile')) return <Profile />
  if (path.startsWith('/admin')) return <Admin />
  if (path.startsWith('/auth')) return <Auth />
  return <Discover />
}

function App() {
  return (
    <StoreProvider>
      <Gate>
        <div className="shell pb-24">
          <Router />
        </div>
        <BottomNav />
      </Gate>
    </StoreProvider>
  )
}

const el = document.getElementById('root')!
createRoot(el).render(
  <StrictMode>
    <App />
  </StrictMode>
)
