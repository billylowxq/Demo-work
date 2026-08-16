'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { supabase, CLOUD_ENABLED } from '@/lib/supabase/client'
import { ensureProfile } from '@/lib/repo'
import { Header } from '@/components/ui'

export default function Auth() {
  const { mode, isGuest, me, signIn, signOut, refresh } = useStore()
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [needsProfile, setNeedsProfile] = useState(false)

  // After the magic link lands the user is authenticated but may not yet
  // have a profile row — that is where the username is chosen.
  useEffect(() => {
    async function check() {
      const sb = supabase()
      if (!sb) return
      const { data } = await sb.auth.getUser()
      if (!data.user) return
      const { data: profile } = await sb
        .from('profiles')
        .select('id')
        .eq('id', data.user.id)
        .maybeSingle()
      setNeedsProfile(!profile)
    }
    check()
  }, [isGuest])

  if (mode === 'local') {
    return (
      <main>
        <Header title="Accounts" />
        <div className="px-5">
          <div className="rounded-2xl border border-[#332c25] bg-[#1a1714] p-4">
            <p className="text-sm font-semibold">Running in prototype mode</p>
            <p className="mt-2 text-[12px] leading-relaxed text-[#a6998a]">
              No database is configured, so there are no real accounts. Everything you do is stored in
              this browser only — another person opening the same URL sees the seeded data, not your
              reviews.
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-[#a6998a]">
              Add <code className="text-[#f5a524]">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="text-[#f5a524]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to switch on real
              accounts and shared reviews. See the README.
            </p>
          </div>
          <Link href="/profile" className="mt-3 block text-center text-sm text-[#f5a524]">
            Use the prototype account switcher →
          </Link>
        </div>
      </main>
    )
  }

  if (!isGuest && !needsProfile) {
    return (
      <main>
        <Header title="Account" />
        <div className="px-5">
          <div className="rounded-2xl border border-[#332c25] bg-[#1a1714] p-4">
            <p className="text-sm">
              Signed in as <span className="font-semibold text-[#f5a524]">{me.username}</span>
            </p>
            <button
              onClick={() => signOut()}
              className="mt-3 w-full rounded-xl border border-[#332c25] py-2.5 text-sm text-[#a6998a]"
            >
              Sign out
            </button>
          </div>
        </div>
      </main>
    )
  }

  if (needsProfile) {
    return (
      <main>
        <Header title="Pick a username" subtitle="This is what reviewers will see." />
        <div className="px-5">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="makan_kaki_kl"
            maxLength={24}
            className="w-full rounded-xl border border-[#332c25] bg-[#1a1714] p-3 text-sm outline-none focus:border-[#f5a524]/60"
          />
          <button
            disabled={username.trim().length < 3 || busy}
            onClick={async () => {
              setBusy(true)
              try {
                await ensureProfile(username.trim())
                await refresh()
                setNeedsProfile(false)
              } catch (e) {
                setMsg(e instanceof Error ? e.message : 'Could not create profile')
              } finally {
                setBusy(false)
              }
            }}
            className="mt-3 w-full rounded-xl bg-[#f5a524] py-3 text-sm font-bold text-[#100e0c] disabled:opacity-40"
          >
            {busy ? 'Creating…' : 'Create account'}
          </button>
          {msg && <p className="mt-2 text-xs text-[#ef4444]">{msg}</p>}
          <p className="mt-3 text-[11px] leading-relaxed text-[#6f6459]">
            3–24 characters, and it must be unique. You start at Newcomer — your reviews count for
            half a vote until you build credibility.
          </p>
        </div>
      </main>
    )
  }

  return (
    <main>
      <Header title="Sign in" subtitle="Reading is open to everyone. Writing needs an account." />
      <div className="px-5">
        <input
          type="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className="w-full rounded-xl border border-[#332c25] bg-[#1a1714] p-3 text-sm outline-none focus:border-[#f5a524]/60"
        />
        <button
          disabled={!email.includes('@') || busy}
          onClick={async () => {
            setBusy(true)
            const res = await signIn(email.trim())
            setMsg(res.message)
            setBusy(false)
          }}
          className="mt-3 w-full rounded-xl bg-[#f5a524] py-3 text-sm font-bold text-[#100e0c] disabled:opacity-40"
        >
          {busy ? 'Sending…' : 'Email me a sign-in link'}
        </button>
        {msg && <p className="mt-3 text-center text-xs text-[#34d399]">{msg}</p>}

        <p className="mt-4 text-[11px] leading-relaxed text-[#6f6459]">
          No password. We email you a one-time link. Email verification is what &ldquo;verified
          reviewer&rdquo; rests on, so it is the one hoop worth keeping.
        </p>
      </div>
    </main>
  )
}
