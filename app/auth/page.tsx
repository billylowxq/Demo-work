'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { C, Crest } from '@/components/ui'

/* Registration: email → 6-digit code → username.
 *
 * The code is issued and checked by Supabase Auth, not by this file.
 * Hand-rolling OTP means hand-rolling constant-time comparison, expiry,
 * attempt limits and replay protection — four chances to get security
 * wrong for no gain. What lives here is only the flow around it.
 *
 * With no database configured the same three steps run against the local
 * store and the code is printed on screen, so the flow can be walked
 * through before any of it is wired up. */

type Step = 'email' | 'code' | 'username' | 'done'

export default function Auth() {
  const {
    mode, isGuest, me, otp, requestOtp, verifyOtp, completeRegistration, cancelOtp,
    needsUsername, signOut,
  } = useStore()

  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [username, setUsername] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const codeRef = useRef<HTMLInputElement>(null)

  const signedIn = !isGuest && !needsUsername
  const step: Step = needsUsername ? 'username' : otp ? 'code' : signedIn ? 'done' : 'email'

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

  async function send() {
    setBusy(true); setErr(null); setNote(null)
    const res = await requestOtp(email)
    if (res.ok) { setNote(res.message); setCode('') } else setErr(res.message)
    setBusy(false)
  }

  async function check() {
    setBusy(true); setErr(null); setNote(null)
    const res = await verifyOtp(code)
    if (!res.ok) setErr(res.message)
    else setNote(res.message)
    setBusy(false)
  }

  async function finish() {
    setBusy(true); setErr(null); setNote(null)
    const res = await completeRegistration(username)
    if (!res.ok) setErr(res.message)
    setBusy(false)
  }

  return (
    <main>
      <Crest
        title={step === 'done' ? 'Account' : step === 'username' ? 'Pick a username' : 'Sign in or join'}
        subtitle={
          step === 'done'
            ? undefined
            : step === 'username'
              ? 'This is the name attached to every review you write.'
              : 'Reading is open to everyone. Writing needs a verified email.'
        }
      />

      <div className="px-5 pt-4 pb-10 lg:mx-auto lg:w-full lg:max-w-xl lg:pt-10 lg:pb-16">
        <Steps step={step} />

        {step === 'email' && (
          <div className="cut mt-4 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
            <label className="text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
              Email address
            </label>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && email.includes('@') && send()}
              placeholder="you@email.com"
              className={`${field} mt-2`}
              style={fieldStyle}
            />
            <button
              disabled={!email.includes('@') || busy}
              onClick={send}
              className={primary}
              style={{ background: C.gold, color: '#fffdf8' }}
            >
              {busy ? 'Sending…' : 'Email me a 6-digit code'}
            </button>
            <p className="mt-3 text-[11px] leading-relaxed" style={{ color: C.muted }}>
              No password to forget or leak. The code proves you can read that inbox, which is the
              whole claim &ldquo;verified reviewer&rdquo; rests on — so it is the one hoop worth keeping.
            </p>
          </div>
        )}

        {step === 'code' && otp && (
          <div className="cut mt-4 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
            <p className="text-[13px]" style={{ color: C.ink }}>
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
              onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && check()}
              placeholder="000000"
              className={`${field} mt-2 text-center font-mono text-2xl tracking-[0.4em]`}
              style={fieldStyle}
            />

            <button
              disabled={code.length !== 6 || busy}
              onClick={check}
              className={primary}
              style={{ background: C.leaf, color: '#fffdf8' }}
            >
              {busy ? 'Checking…' : 'Verify'}
            </button>

            <div className="mt-3 flex items-center justify-between text-[11px]">
              <button
                onClick={() => { cancelOtp(); setCode(''); setErr(null); setNote(null) }}
                className="cursor-pointer font-bold"
                style={{ color: C.navy }}
              >
                ← Use a different email
              </button>
              <button
                disabled={cooldown > 0 || busy}
                onClick={send}
                className="cursor-pointer font-bold disabled:opacity-40"
                style={{ color: C.navy }}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
          </div>
        )}

        {step === 'username' && (
          <div className="cut mt-4 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
            <p className="text-[13px] font-bold" style={{ color: C.leaf }}>✓ Email verified</p>
            <label className="mt-4 block text-[11px] font-bold uppercase tracking-wide" style={{ color: C.muted }}>
              Username
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && username.trim().length >= 3 && finish()}
              placeholder="makan_kaki_kl"
              maxLength={24}
              className={`${field} mt-2`}
              style={fieldStyle}
            />
            <button
              disabled={username.trim().length < 3 || busy}
              onClick={finish}
              className={primary}
              style={{ background: C.gold, color: '#fffdf8' }}
            >
              {busy ? 'Creating…' : 'Create account'}
            </button>
            <p className="mt-3 text-[11px] leading-relaxed" style={{ color: C.muted }}>
              3–24 characters, letters, numbers and underscores. You start at Newcomer — your ratings
              count for half a vote until you have built some credibility.
            </p>
          </div>
        )}

        {step === 'done' && (
          <div className="cut mt-4 rounded-2xl p-4 lg:p-5" style={{ background: C.card }}>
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
              {mode === 'cloud'
                ? 'Your reviews are shared with everyone.'
                : 'Prototype mode — this account lives in this browser only.'}
            </p>
            <button
              onClick={() => signOut()}
              className="tint mt-4 w-full cursor-pointer rounded-xl py-2.5 text-sm font-bold"
              style={{ background: C.paper2, color: C.muted }}
            >
              Sign out
            </button>
            <Link href="/" className="mt-3 block text-center text-sm font-bold" style={{ color: C.navy }}>
              Back to discover →
            </Link>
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

function Steps({ step }: { step: Step }) {
  const order: Step[] = ['email', 'code', 'username']
  const at = order.indexOf(step)
  if (step === 'done') return null
  return (
    <ol className="flex items-center gap-2">
      {[
        ['Email', 'Your address'],
        ['Verify', '6-digit code'],
        ['Name', 'Pick a username'],
      ].map(([label, hint], i) => {
        const done = i < at
        const now = i === at
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold"
              style={{
                background: done ? C.leaf : now ? C.navy : C.paper2,
                color: done || now ? '#fffdf8' : C.muted,
              }}
            >
              {done ? '✓' : i + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-bold leading-tight" style={{ color: now ? C.ink : C.muted }}>
                {label}
              </span>
              <span className="hidden text-[10px] lg:block" style={{ color: C.muted }}>{hint}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
