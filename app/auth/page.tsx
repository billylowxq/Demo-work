'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { C, Crest } from '@/components/ui'

/* Sign in and registration.
 *
 * Two doors on one panel. Signing in takes a username or an email plus a
 * password; registering takes an email and a password, verifies the
 * address with a 6-digit code, then claims a username.
 *
 * Supabase Auth owns credentials and codes in cloud mode. Hand-rolling
 * either means hand-rolling constant-time comparison, expiry, attempt
 * limits and replay protection — four chances to get security wrong for
 * no gain. What lives here is the flow around it.
 *
 * With no database configured the same steps run against the local store
 * and the code is printed on screen, so the whole thing is walkable
 * before any of it is wired up. */

type Step = 'panel' | 'code' | 'username' | 'done'
type Tab = 'signin' | 'register'

/** The query string arrives differently in the two builds — a real query
 *  in Next, and inside the hash in the single-file demo. Reading it from
 *  the URL directly avoids needing a Suspense boundary for
 *  useSearchParams on a statically rendered route. */
function readParams(): URLSearchParams {
  if (typeof window === 'undefined') return new URLSearchParams()
  const hash = window.location.hash.replace(/^#/, '')
  const q = hash.includes('?') ? hash.slice(hash.indexOf('?')) : window.location.search
  return new URLSearchParams(q)
}

export default function Auth() {
  const {
    mode, isGuest, me, otp, signIn, register, requestOtp, verifyOtp,
    completeRegistration, cancelOtp, needsUsername, signOut,
  } = useStore()
  const router = useRouter()

  const [tab, setTab] = useState<Tab>('signin')
  const [next, setNext] = useState('/')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [username, setUsername] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const codeRef = useRef<HTMLInputElement>(null)

  const signedIn = !isGuest && !needsUsername
  const step: Step = needsUsername ? 'username' : otp ? 'code' : signedIn ? 'done' : 'panel'

  useEffect(() => {
    const p = readParams()
    if (p.get('tab') === 'register') setTab('register')
    const n = p.get('next')
    if (n && n.startsWith('/')) setNext(n)
  }, [])

  // Resend cooldown, driven off the timestamp in the store so it survives
  // a re-render and cannot be reset by navigating away and back.
  useEffect(() => {
    if (!otp) {
      setCooldown(0)
      return
    }
    const tick = () => setCooldown(Math.max(0, 45 - Math.floor((Date.now() - otp.sentAt) / 1000)))
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [otp])

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus()
  }, [step])

  const field = 'cut w-full rounded-2xl p-3.5 text-sm outline-none'
  const fieldStyle = { background: C.card, color: C.ink }
  const primary =
    'lift cut-lift mt-3 w-full cursor-pointer rounded-2xl py-3.5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-40'

  const clear = () => { setErr(null); setNote(null) }

  async function doSignIn() {
    setBusy(true); clear()
    const res = await signIn(identifier, password)
    if (!res.ok) setErr(res.message)
    else { setPassword(''); router.push(next) }
    setBusy(false)
  }

  async function doRegister() {
    setBusy(true); clear()
    const res = await register(email, password)
    if (res.ok) { setNote(res.message); setCode('') } else setErr(res.message)
    setBusy(false)
  }

  /* Resending goes through the one-time-code path rather than signing up
     again — a second signUp with a different password is not a resend. */
  async function resend() {
    if (!otp) return
    setBusy(true); clear()
    const res = await requestOtp(otp.email)
    if (res.ok) setNote(res.message)
    else setErr(res.message)
    setBusy(false)
  }

  async function doVerify() {
    setBusy(true); clear()
    const res = await verifyOtp(code)
    if (!res.ok) setErr(res.message)
    else {
      setNote(res.message)
      if (!res.needsUsername) router.push(next)
    }
    setBusy(false)
  }

  async function doFinish() {
    setBusy(true); clear()
    const res = await completeRegistration(username)
    if (!res.ok) setErr(res.message)
    else router.push(next)
    setBusy(false)
  }

  async function codeInstead() {
    setBusy(true); clear()
    const addr = identifier.includes('@') ? identifier : ''
    if (!addr) {
      setErr('Enter your email address to get a code.')
      setBusy(false)
      return
    }
    const res = await requestOtp(addr)
    if (res.ok) setNote(res.message)
    else setErr(res.message)
    setBusy(false)
  }

  return (
    <main>
      <Crest
        title={
          step === 'done' ? 'Account'
            : step === 'username' ? 'Pick a username'
            : step === 'code' ? 'Check your email'
            : tab === 'register' ? 'Create an account' : 'Sign in'
        }
        subtitle={
          step === 'done' ? undefined
            : step === 'username' ? 'This is the name attached to every review you write.'
            : 'Reading is open to everyone. Writing and voting need a verified account.'
        }
      />

      <div className="px-5 pt-4 pb-10 lg:mx-auto lg:w-full lg:max-w-xl lg:pt-10 lg:pb-16">
        {step === 'panel' && (
          <>
            <div className="cut flex gap-1 rounded-2xl p-1" style={{ background: C.card }}>
              {([['signin', 'Sign in'], ['register', 'Create account']] as [Tab, string][]).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => { setTab(id); clear() }}
                  className="flex-1 cursor-pointer rounded-xl py-2.5 text-[12px] font-extrabold transition-colors"
                  style={{ background: tab === id ? C.navy : 'transparent', color: tab === id ? C.card : C.muted }}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'signin' ? (
              <div className="cut mt-3 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
                <label className="text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                  Username or email
                </label>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && identifier && password && doSignIn()}
                  autoComplete="username"
                  placeholder="honestadmin"
                  className={`${field} mt-2`}
                  style={fieldStyle}
                />

                <label className="mt-4 block text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                  Password
                </label>
                <div className="relative mt-2">
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && identifier && password && doSignIn()}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className={`${field} pr-16`}
                    style={fieldStyle}
                  />
                  <button
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[11px] font-bold"
                    style={{ color: C.navy }}
                  >
                    {showPw ? 'Hide' : 'Show'}
                  </button>
                </div>

                <button
                  disabled={!identifier || !password || busy}
                  onClick={doSignIn}
                  className={primary}
                  style={{ background: C.navy, color: '#fffdf8' }}
                >
                  {busy ? 'Signing in…' : 'Sign in'}
                </button>

                <button
                  onClick={codeInstead}
                  disabled={busy}
                  className="mt-3 w-full cursor-pointer text-center text-[11px] font-bold"
                  style={{ color: C.navy }}
                >
                  Email me a one-time code instead
                </button>

                {mode === 'local' && (
                  <div
                    className="mt-4 rounded-xl px-3 py-2.5 text-[11px] leading-relaxed"
                    style={{ background: '#f7edd9', color: '#8a6420' }}
                  >
                    <strong>Prototype mode.</strong> The built-in admin is{' '}
                    <span className="font-mono font-extrabold">honestadmin</span> /{' '}
                    <span className="font-mono font-extrabold">abc123</span>. There is no server here —
                    that pair unlocks a sandbox in this browser, not an account, and it stops working
                    the moment a database is connected.
                  </div>
                )}
              </div>
            ) : (
              <div className="cut mt-3 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
                <label className="text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                  Email address
                </label>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                  className={`${field} mt-2`}
                  style={fieldStyle}
                />

                <label className="mt-4 block text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
                  Password
                </label>
                <div className="relative mt-2">
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && email.includes('@') && password.length >= 8 && doRegister()}
                    autoComplete="new-password"
                    placeholder="at least 8 characters"
                    className={`${field} pr-16`}
                    style={fieldStyle}
                  />
                  <button
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[11px] font-bold"
                    style={{ color: C.navy }}
                  >
                    {showPw ? 'Hide' : 'Show'}
                  </button>
                </div>
                <p className="mt-1.5 text-[10px]" style={{ color: password && password.length < 8 ? C.chili : C.muted }}>
                  {password && password.length < 8 ? `${8 - password.length} more characters` : 'Minimum 8 characters'}
                </p>

                <button
                  disabled={!email.includes('@') || password.length < 8 || busy}
                  onClick={doRegister}
                  className={primary}
                  style={{ background: C.gold, color: '#fffdf8' }}
                >
                  {busy ? 'Sending…' : 'Send verification code'}
                </button>

                <p className="mt-3 text-[11px] leading-relaxed" style={{ color: C.muted }}>
                  We email a 6-digit code to prove you can read that inbox. That is the whole claim
                  &ldquo;verified reviewer&rdquo; rests on, so it is the one hoop worth keeping.
                </p>
              </div>
            )}
          </>
        )}

        {step === 'code' && otp && (
          <div className="cut mt-1 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
            <Steps at={1} />
            <p className="mt-4 text-[13px]" style={{ color: C.ink }}>
              Code sent to <span className="font-extrabold">{otp.email}</span>
            </p>

            {otp.devCode && (
              <p
                className="mt-3 rounded-xl px-3 py-2.5 text-[12px] leading-snug"
                style={{ background: '#f7edd9', color: '#8a6420' }}
              >
                <strong>Prototype mode.</strong> No mail server is configured, so here is the code
                instead: <span className="font-mono text-[15px] font-extrabold">{otp.devCode}</span>
              </p>
            )}

            <label className="mt-4 block text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
              6-digit code
            </label>
            <input
              ref={codeRef}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && doVerify()}
              placeholder="000000"
              className={`${field} mt-2 text-center font-mono text-2xl tracking-[0.4em]`}
              style={fieldStyle}
            />

            <button
              disabled={code.length !== 6 || busy}
              onClick={doVerify}
              className={primary}
              style={{ background: C.leaf, color: '#fffdf8' }}
            >
              {busy ? 'Checking…' : 'Verify'}
            </button>

            <div className="mt-3 flex items-center justify-between text-[11px]">
              <button
                onClick={() => { cancelOtp(); setCode(''); clear() }}
                className="cursor-pointer font-bold"
                style={{ color: C.navy }}
              >
                ← Start again
              </button>
              <button
                disabled={cooldown > 0 || busy}
                onClick={resend}
                className="cursor-pointer font-bold disabled:opacity-40"
                style={{ color: C.navy }}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
          </div>
        )}

        {step === 'username' && (
          <div className="cut mt-1 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
            <Steps at={2} />
            <p className="mt-4 text-[13px] font-bold" style={{ color: C.leaf }}>✓ Email verified</p>
            <label className="mt-4 block text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
              Username
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && username.trim().length >= 3 && doFinish()}
              placeholder="makan_kaki_kl"
              maxLength={24}
              className={`${field} mt-2`}
              style={fieldStyle}
            />
            <button
              disabled={username.trim().length < 3 || busy}
              onClick={doFinish}
              className={primary}
              style={{ background: C.gold, color: '#fffdf8' }}
            >
              {busy ? 'Creating…' : 'Finish'}
            </button>
            <p className="mt-3 text-[11px] leading-relaxed" style={{ color: C.muted }}>
              3–24 characters, letters, numbers and underscores. You start at Newcomer — your ratings
              count for half a vote until you have built some credibility.
            </p>
          </div>
        )}

        {step === 'done' && (
          <div className="cut mt-1 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
            <p className="text-sm" style={{ color: C.ink }}>
              Signed in as <span className="font-extrabold" style={{ color: C.navy }}>{me.username}</span>
              {me.isAdmin && (
                <span
                  className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold"
                  style={{ background: C.navy, color: C.card }}
                >
                  ADMIN
                </span>
              )}
            </p>
            <p className="mt-2 text-[12px]" style={{ color: C.muted }}>
              {me.isAdmin
                ? 'You have the console as well as everything a member can do.'
                : mode === 'cloud'
                  ? 'Your reviews are shared with everyone.'
                  : 'Prototype mode — this account lives in this browser only.'}
            </p>
            <div className="mt-4 space-y-2">
              {me.isAdmin && (
                <Link
                  href="/admin"
                  className="lift cut-lift block rounded-2xl py-3 text-center text-sm font-extrabold"
                  style={{ background: C.navy, color: '#fffdf8' }}
                >
                  Open the console
                </Link>
              )}
              <Link
                href="/"
                className="cut tint block rounded-2xl py-3 text-center text-sm font-bold"
                style={{ background: C.paper2, color: C.navy }}
              >
                Back to discover
              </Link>
              <button
                onClick={() => signOut()}
                className="w-full cursor-pointer py-2 text-center text-[12px] font-semibold"
                style={{ color: C.muted }}
              >
                Sign out
              </button>
            </div>
          </div>
        )}

        {err && (
          <p
            className="mt-3 rounded-xl px-3 py-2 text-center text-xs font-semibold"
            style={{ background: '#fbe9e6', color: C.chili }}
          >
            {err}
          </p>
        )}
        {note && !err && step !== 'code' && (
          <p className="mt-3 text-center text-xs font-semibold" style={{ color: C.leaf }}>{note}</p>
        )}
      </div>
    </main>
  )
}

function Steps({ at }: { at: number }) {
  return (
    <ol className="flex items-center gap-2">
      {['Email & password', 'Verify', 'Username'].map((label, i) => {
        const done = i < at
        const now = i === at
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold"
              style={{
                background: done ? C.leaf : now ? C.navy : C.paper2,
                color: done || now ? '#fffdf8' : C.muted,
              }}
            >
              {done ? '✓' : i + 1}
            </span>
            <span
              className="truncate text-[10px] font-bold lg:text-[11px]"
              style={{ color: now ? C.ink : C.muted }}
            >
              {label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
