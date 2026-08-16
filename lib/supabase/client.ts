import { createBrowserClient } from '@supabase/ssr'

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
export const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

/** Cloud mode switches on only when both variables are present. With them
 *  absent the app runs entirely on seeded local state, which is what makes
 *  `npm run dev` work with zero configuration. */
export const CLOUD_ENABLED = Boolean(SUPABASE_URL && SUPABASE_ANON)

let cached: ReturnType<typeof createBrowserClient> | null = null

export function supabase() {
  if (!CLOUD_ENABLED) return null
  if (!cached) cached = createBrowserClient(SUPABASE_URL, SUPABASE_ANON)
  return cached
}
