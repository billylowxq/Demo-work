'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { supabase } from '@/lib/supabase/client'
import { ensureProfile } from '@/lib/repo'
import { C, Crest } from '@/components/ui'

export default function Auth() {
  const { mode, isGuest, me, signIn, signOut, refresh } = useStore()
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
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
      const { data: profile } = await sb.from('profiles').select('id').eq('id', data.user.id).maybeSingle()
      setNeedsProfile(!profile)
    }
    check()
  }, [isGuest])

  const field = 'cut w-full rounded-2xl p-3.5 text-sm outline-none'
  const fieldStyle = { background: C.card, color: C.ink }
  const primary =
    'lift cut-lift mt-3 w-full cursor-pointer rounded-2xl py-3.5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-40'

  if (mode === 'local') {
    return (
      <main>
        <Crest title="Accounts" subtitle="Prototype mode — no database connected" />
        <div className="px-5 pt-4 lg:mx-auto lg:w-full lg:max-w-xl lg:pt-10 lg:pb-16">
          <div className="cut rounded-2xl p-4" style={{ background: C.card }}>
            <p className="text-sm font-extrabold" style={{ color: C.ink }}>
              Running in prototype mode
            </p>
            <p className="mt-2 text-[12px] leading-relaxed" style={{ color: C.muted }}>
              No database is configured, so there are no real accounts. Everything you do is stored in
              this browser only — another person opening the same URL sees the seeded data, not your
              reviews.
            </p>
            <p className="mt-2 text-[12px] leading-relaxed" style={{ color: C.muted }}>
              Add <code style={{ color: C.navy }}>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code style={{ color: C.navy }}>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to switch on real
              accounts and shared reviews. See the README.
            </p>
          </div>
          <Link
            href="/profile"
            className="mt-3 block text-center text-sm font-bold"
            style={{ color: C.navy }}
          >
            Use the prototype account switcher →
          </Link>
        </div>
      </main>
    )
  }

  if (!isGuest && !needsProfile) {
    return (
      <main>
        <Crest title="Account" />
        <div className="px-5 pt-4 lg:mx-auto lg:w-full lg:max-w-xl lg:pt-10 lg:pb-16">
          <div className="cut rounded-2xl p-4" style={{ background: C.card }}>
            <p className="text-sm" style={{ color: C.ink }}>
              Signed in as <span className="font-extrabold" style={{ color: C.navy }}>{me.username}</span>
            </p>
            <button
              onClick={() => signOut()}
              className="tint mt-3 w-full cursor-pointer rounded-xl py-2.5 text-sm font-bold"
              style={{ background: C.paper2, color: C.muted }}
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
        <Crest title="Pick a username" subtitle="This is what reviewers will see." />
        <div className="px-5 pt-4 lg:mx-auto lg:w-full lg:max-w-xl lg:pt-10 lg:pb-16">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="makan_kaki_kl"
            maxLength={24}
            className={field}
            style={fieldStyle}
          />
          <button
            disabled={username.trim().length < 3 || busy}
            onClick={async () => {
              setBusy(true)
              setErr(null)
              try {
                await ensureProfile(username.trim())
                await refresh()
                setNeedsProfile(false)
              } catch (e) {
                setErr(e instanceof Error ? e.message : 'Could not create profile')
              } finally {
                setBusy(false)
              }
            }}
            className={primary}
            style={{ background: C.gold, color: '#fffdf8' }}
          >
            {busy ? 'Creating…' : 'Create account'}
          </button>
          {err && <p className="mt-2 text-xs font-semibold" style={{ color: C.chili }}>{err}</p>}
          <p className="mt-3 text-[11px] leading-relaxed" style={{ color: C.muted }}>
            3–24 characters, and it must be unique. You start at Newcomer — your reviews count for
            half a vote until you build credibility.
          </p>
        </div>
      </main>
    )
  }

  return (
    <main>
      <Crest title="Sign in" subtitle="Reading is open to everyone. Writing needs an account." />
      <div className="px-5 pt-4 lg:mx-auto lg:w-full lg:max-w-xl lg:pt-10 lg:pb-16">
        <input
          type="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className={field}
          style={fieldStyle}
        />
        <button
          disabled={!email.includes('@') || busy}
          onClick={async () => {
            setBusy(true)
            const res = await signIn(email.trim())
            if (res.ok) setMsg(res.message)
            else setErr(res.message)
            setBusy(false)
          }}
          className={primary}
          style={{ background: C.gold, color: '#fffdf8' }}
        >
          {busy ? 'Sending…' : 'Email me a sign-in link'}
        </button>
        {msg && <p className="mt-3 text-center text-xs font-semibold" style={{ color: C.leaf }}>{msg}</p>}
        {err && <p className="mt-3 text-center text-xs font-semibold" style={{ color: C.chili }}>{err}</p>}

        <p className="mt-4 text-[11px] leading-relaxed" style={{ color: C.muted }}>
          No password. We email you a one-time link. Email verification is what &ldquo;verified
          reviewer&rdquo; rests on, so it is the one hoop worth keeping.
        </p>
      </div>
    </main>
  )
}
