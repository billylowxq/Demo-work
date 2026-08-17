'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { PLACES, REVIEWS, USERS, CURRENT_USER_ID, DEMO_PASSWORDS, DEMO_EMAILS } from './demo-data'
import type {
  ActionResult, AdminAction, AdminUser, Place, Review, ReviewStatus, User, UserStatus, Vote,
} from './types'
import { auditReview, type AuditResult } from './audit'
import { POINTS, applyVoteToAuthor, enforceStatus } from './scoring'
import {
  checkAdminGrant, checkCredibility, checkReviewStatus, checkUserStatus, creditForTransition,
} from './admin-rules'
import { CLOUD_ENABLED, supabase } from './supabase/client'
import * as repo from './repo'

const STORAGE_KEY = 'honest-app:v1'

/** Who becomes an admin in prototype mode. In cloud mode this list lives
 *  in the admin_allowlist table and the client never sees it — here it is
 *  visible by necessity, which is one more reason prototype mode is not
 *  something to expose publicly. */
const LOCAL_ADMIN_ALLOWLIST = ['billy@ark.tg']

const OTP_TTL_MS = 10 * 60 * 1000
const OTP_RESEND_MS = 45 * 1000

/** Stand-in profile for a signed-out visitor in cloud mode. Browsing is
 *  open to everyone; writing and voting are not. */
const GUEST: User = {
  id: 'guest',
  username: 'guest',
  joinedAt: '',
  credibility: 0,
  verifiedReviews: 0,
  upvotesReceived: 0,
  downvotesReceived: 0,
  status: 'active',
}

export interface PendingOtp {
  email: string
  sentAt: number
  /** Prototype mode only: there is no mail server, so the code is shown
   *  on screen. Never populated when a database is configured. */
  devCode?: string
  attempts: number
}

interface State {
  users: Record<string, User>
  /* Prototype mode only. There is no server here, so these guard a
     browser-local sandbox rather than an account; cloud mode never reads
     them and Supabase Auth owns credentials there. */
  passwords: Record<string, string>
  emails: Record<string, string>
  places: Place[]
  reviews: Review[]
  votes: Vote[]
  adminActions: AdminAction[]
  currentUserId: string
  /** First-run flow: welcome seen, then a category chosen. */
  onboarded: boolean
  category: string | null
}

interface Ctx extends State {
  me: User
  ready: boolean
  mode: 'local' | 'cloud'
  isGuest: boolean
  isAdmin: boolean
  error: string | null
  reviewsFor: (placeId: string) => Review[]
  liveReviewsFor: (placeId: string) => Review[]
  visiblePlaces: Place[]
  myVote: (reviewId: string) => 1 | -1 | 0
  castVote: (reviewId: string, value: 1 | -1) => void
  submitReview: (placeId: string, rating: number, body: string) => AuditResult
  previewAudit: (placeId: string, body: string) => AuditResult

  // ---- admin ----
  adminUsers: AdminUser[] | null
  loadAdminUsers: () => Promise<void>
  adminSetReviewStatus: (reviewId: string, status: ReviewStatus, reason: string) => Promise<ActionResult>
  adminSetUserStatus: (userId: string, status: UserStatus, reason: string) => Promise<ActionResult>
  adminAdjustCredibility: (userId: string, delta: number, reason: string) => Promise<ActionResult>
  adminSetAdmin: (userId: string, isAdmin: boolean, reason: string) => Promise<ActionResult>
  adminUpsertPlace: (place: Partial<Place> & { name: string; lat: number; lng: number }, reason: string) => Promise<ActionResult>
  adminSetPlaceHidden: (placeId: string, hidden: boolean, reason: string) => Promise<ActionResult>
  adminMergePlaces: (fromId: string, intoId: string, reason: string) => Promise<ActionResult>

  // ---- accounts ----
  otp: PendingOtp | null
  signIn: (identifier: string, password: string) => Promise<ActionResult>
  register: (email: string, password: string) => Promise<ActionResult>
  requestOtp: (email: string) => Promise<ActionResult>
  verifyOtp: (code: string) => Promise<ActionResult & { needsUsername?: boolean }>
  completeRegistration: (username: string) => Promise<ActionResult>
  cancelOtp: () => void
  needsUsername: boolean

  /** Guests browse freely; the moment they try to write or vote this
   *  raises the sign-in panel and remembers where to send them back. */
  authPrompt: { intent: string; returnTo: string } | null
  requireAccount: (intent: string) => boolean
  dismissAuthPrompt: () => void

  switchUser: (userId: string) => void
  reset: () => void
  refresh: () => Promise<void>
  signOut: () => Promise<void>
  completeWelcome: () => void
  setCategory: (id: string) => void
  restartOnboarding: () => void
}

const StoreContext = createContext<Ctx | null>(null)

function localSeed(): State {
  return {
    users: Object.fromEntries(USERS.map((u) => [u.id, u])),
    passwords: { ...DEMO_PASSWORDS },
    emails: { ...DEMO_EMAILS },
    places: PLACES,
    reviews: REVIEWS,
    votes: [],
    adminActions: [],
    /* Signed out by default, in both modes. Browsing is the thing anyone
       can do; an account is what writing and voting need. Starting on a
       seeded persona made the product look like it required one. */
    currentUserId: 'guest',
    onboarded: false,
    category: null,
  }
}

function emptyState(): State {
  return {
    users: {},
    passwords: {},
    emails: {},
    places: [],
    reviews: [],
    votes: [],
    adminActions: [],
    currentUserId: 'guest',
    onboarded: false,
    category: null,
  }
}

const ok = (message: string): ActionResult => ({ ok: true, message })
const fail = (message: string): ActionResult => ({ ok: false, message })

/** Database errors arrive as raw Postgres text. The useful part is the
 *  message our own `raise exception` wrote; the rest is noise to a
 *  moderator who just wants to know why the button did nothing. */
function readableError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e)
  return raw
    .replace(/^.*violates row-level security policy.*$/i, 'The database refused this — you do not have rights to it.')
    .replace(/^new row violates.*$/i, 'The database refused this.')
    .trim()
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const mode: 'local' | 'cloud' = CLOUD_ENABLED ? 'cloud' : 'local'
  const [state, setState] = useState<State>(() => (CLOUD_ENABLED ? emptyState() : localSeed()))
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [adminUsers, setAdminUsers] = useState<AdminUser[] | null>(null)
  const [otp, setOtp] = useState<PendingOtp | null>(null)
  const [needsUsername, setNeedsUsername] = useState(false)
  const [authPrompt, setAuthPrompt] = useState<{ intent: string; returnTo: string } | null>(null)
  /* Held between "create account" and the code step: cloud mode has
     already created the auth user with this password, prototype mode
     needs it when the profile is finally written. */
  const [pendingPassword, setPendingPassword] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (mode !== 'cloud') return
    try {
      const snap = await repo.loadSnapshot()
      if (!snap) return
      setState((prev) => ({
        ...prev,
        users: snap.users,
        places: snap.places,
        reviews: snap.reviews,
        votes: snap.votes,
        adminActions: snap.adminActions,
        currentUserId: snap.meId ?? 'guest',
      }))
      // Signed in but no profile row yet: the OTP was verified and the
      // username step is still outstanding.
      if (snap.meId && !snap.users[snap.meId]) setNeedsUsername(true)
      else setNeedsUsername(false)
      setError(null)
    } catch (e) {
      setError(readableError(e))
    }
  }, [mode])

  // Boot: hydrate from localStorage (local mode) or the database (cloud mode).
  useEffect(() => {
    let cancelled = false

    async function boot() {
      if (mode === 'cloud') {
        await refresh()
      } else {
        try {
          const raw = window.localStorage.getItem(STORAGE_KEY)
          if (raw && !cancelled) {
            const parsed = JSON.parse(raw) as Partial<State>
            /* Venues are merged rather than taken from either side alone.
               Reading them only from the seed would throw away anything
               added or hidden in the console; reading them only from
               storage would freeze the venue list at whatever shipped the
               day this browser first loaded the app. */
            const merged = new Map((parsed.places ?? []).map((p) => [p.id, p]))
            for (const p of PLACES) if (!merged.has(p.id)) merged.set(p.id, p)
            setState({
              ...localSeed(),
              ...parsed,
              places: [...merged.values()],
              // Seeded credentials win over anything stored, so the built-in
              // admin still works in a browser that cached an older payload.
              passwords: { ...parsed.passwords, ...DEMO_PASSWORDS },
              emails: { ...parsed.emails, ...DEMO_EMAILS },
            })
          }
        } catch {
          /* corrupt payload — fall back to seed */
        }
      }
      if (!cancelled) setReady(true)
    }

    boot()

    const sb = supabase()
    const sub = sb?.auth.onAuthStateChange(() => { refresh() })
    return () => {
      cancelled = true
      sub?.data.subscription.unsubscribe()
    }
  }, [mode, refresh])

  // Persist local mode only. Cloud mode's source of truth is Postgres.
  useEffect(() => {
    if (!ready || mode === 'cloud') return
    try {
      const { users, passwords, emails, places, reviews, votes, adminActions, currentUserId, onboarded, category } = state
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ users, passwords, emails, places, reviews, votes, adminActions, currentUserId, onboarded, category })
      )
    } catch {
      /* quota — non-fatal for a prototype */
    }
  }, [state, ready, mode])

  const value = useMemo<Ctx>(() => {
    /* Prototype mode used to have no signed-out state at all: a seeded
       account was always current, so /auth could only ever say "signed in
       as …" and the registration flow was unreachable without a database.
       Treating an unknown current user as a guest fixes that in both modes. */
    const isGuest = state.currentUserId === 'guest' || !state.users[state.currentUserId]
    const me = state.users[state.currentUserId] ?? GUEST
    const isAdmin = Boolean(me.isAdmin)

    const reviewsFor = (placeId: string) => state.reviews.filter((r) => r.placeId === placeId)
    const liveReviewsFor = (placeId: string) =>
      state.reviews.filter((r) => r.placeId === placeId && r.status === 'live')

    // Hidden and merged venues vanish from the public app but stay in the
    // console, which is what "nothing is deleted" has to mean in practice.
    const visiblePlaces = isAdmin ? state.places : state.places.filter((p) => !p.hidden)

    const myVote = (reviewId: string) => {
      const v = state.votes.find((x) => x.reviewId === reviewId && x.voterId === state.currentUserId)
      return (v?.value ?? 0) as 1 | -1 | 0
    }

    function buildContext(placeId: string) {
      const authorHistory = state.reviews.filter((r) => r.authorId === me.id).map((r) => r.body)
      const venueReviews = state.reviews
        .filter((r) => r.placeId === placeId && r.authorId !== me.id)
        .map((r) => r.body)
      const today = new Date().toDateString()
      const reviewsToday = state.reviews.filter(
        (r) => r.authorId === me.id && new Date(r.createdAt).toDateString() === today
      ).length
      return { authorHistory, venueReviews, reviewsToday }
    }

    const previewAudit = (placeId: string, body: string) => auditReview(body, buildContext(placeId))

    const submitReview = (placeId: string, rating: number, body: string) => {
      // The gate runs client-side for instant feedback. The database
      // constraints are what actually protect the data.
      const result = auditReview(body, buildContext(placeId))
      if (result.verdict === 'reject') return result

      const status: Review['status'] = result.verdict === 'pass' ? 'live' : 'held'
      const heldReason =
        status === 'held'
          ? result.signals.find((x) => x.severity === 'fail' || x.severity === 'warn')?.detail
          : undefined

      if (mode === 'cloud') {
        repo
          .insertReview({ placeId, rating, body, status, auditScore: result.score, heldReason })
          .then(refresh)
          .catch((e) => setError(readableError(e)))
        return result
      }

      setState((s) => {
        const isFirst = !s.reviews.some((r) => r.placeId === placeId && r.status === 'live')
        const review: Review = {
          id: `r-${Date.now()}`,
          placeId,
          authorId: s.currentUserId,
          rating,
          body,
          status,
          auditScore: result.score,
          createdAt: new Date().toISOString(),
          upvotes: 0,
          downvotes: 0,
          heldReason,
        }
        const users = { ...s.users }
        if (status === 'live') {
          const author = users[s.currentUserId]
          const gain = POINTS.reviewLive + (isFirst ? POINTS.firstReviewBonus : 0)
          users[s.currentUserId] = enforceStatus({
            ...author,
            credibility: author.credibility + gain,
            verifiedReviews: author.verifiedReviews + 1,
          })
        }
        return { ...s, reviews: [review, ...s.reviews], users }
      })

      return result
    }

    const castVote = (reviewId: string, value: 1 | -1) => {
      if (!requireAccount('vote on a review')) return
      if (mode === 'cloud') {
        repo
          .writeVote(reviewId, value, myVote(reviewId))
          .then(refresh)
          .catch((e) => setError(readableError(e)))
        return
      }

      setState((s) => {
        const review = s.reviews.find((r) => r.id === reviewId)
        if (!review || review.authorId === s.currentUserId) return s

        const existing = s.votes.find((v) => v.reviewId === reviewId && v.voterId === s.currentUserId)
        const votes = s.votes.filter((v) => !(v.reviewId === reviewId && v.voterId === s.currentUserId))
        const users = { ...s.users }
        let up = review.upvotes
        let down = review.downvotes
        let updated = users[review.authorId]

        if (existing) {
          if (existing.value === 1) {
            up -= 1
            updated = {
              ...updated,
              credibility: updated.credibility - POINTS.upvoteReceived,
              upvotesReceived: updated.upvotesReceived - 1,
            }
          } else {
            down -= 1
            updated = {
              ...updated,
              credibility: updated.credibility - POINTS.downvoteReceived,
              downvotesReceived: updated.downvotesReceived - 1,
            }
          }
        }

        const toggledOff = existing?.value === value
        if (!toggledOff) {
          votes.push({ reviewId, voterId: s.currentUserId, value })
          if (value === 1) up += 1
          else down += 1
          updated = applyVoteToAuthor(updated, value)
        } else {
          updated = enforceStatus(updated)
        }

        users[review.authorId] = updated
        const reviews = s.reviews.map((r) => (r.id === reviewId ? { ...r, upvotes: up, downvotes: down } : r))
        return { ...s, votes, reviews, users }
      })
    }

    /* ---------------------------------------------------------------
       Admin
    ---------------------------------------------------------------- */

    const logLocal = (
      s: State,
      action: string,
      targetType: AdminAction['targetType'],
      targetId: string | null,
      targetLabel: string | null,
      reason: string,
      meta: Record<string, unknown> = {}
    ): AdminAction[] => [
      {
        id: (s.adminActions[0]?.id ?? 0) + 1,
        actorId: s.currentUserId,
        actorName: s.users[s.currentUserId]?.username ?? 'unknown',
        action,
        targetType,
        targetId,
        targetLabel,
        reason: reason.trim() || null,
        meta,
        createdAt: new Date().toISOString(),
      },
      ...s.adminActions,
    ]

    const requireAdmin = (): ActionResult | null =>
      isAdmin ? null : fail('Admin privileges required.')

    async function run(cloud: () => Promise<unknown>, local: () => ActionResult, done: string): Promise<ActionResult> {
      if (mode === 'cloud') {
        try {
          await cloud()
          await refresh()
          return ok(done)
        } catch (e) {
          return fail(readableError(e))
        }
      }
      return local()
    }

    const adminSetReviewStatus = async (reviewId: string, status: ReviewStatus, reason: string) => {
      const guard = requireAdmin()
      if (guard) return guard
      const review = state.reviews.find((r) => r.id === reviewId)
      const invalid = checkReviewStatus(review, status, reason)
      if (invalid) return invalid

      return run(
        () => repo.setReviewStatus(reviewId, status, reason),
        () => {
          setState((s) => {
            const r = s.reviews.find((x) => x.id === reviewId)
            if (!r) return s
            const isFirst = !s.reviews.some(
              (x) => x.placeId === r.placeId && x.status === 'live' && x.id !== r.id
            )
            const move = creditForTransition(r.status, status, isFirst)
            const users = { ...s.users }
            const author = users[r.authorId]
            if (author && (move.credibility || move.verified)) {
              users[r.authorId] = enforceStatus({
                ...author,
                credibility: author.credibility + move.credibility,
                verifiedReviews: Math.max(0, author.verifiedReviews + move.verified),
              })
            }
            const place = s.places.find((p) => p.id === r.placeId)
            return {
              ...s,
              users,
              reviews: s.reviews.map((x) =>
                x.id === reviewId
                  ? {
                      ...x,
                      status,
                      moderationReason: reason.trim() || undefined,
                      moderatedBy: s.currentUserId,
                      moderatedAt: new Date().toISOString(),
                    }
                  : x
              ),
              adminActions: logLocal(s, `review.${status}`, 'review', reviewId, place?.name ?? null, reason, {
                from: r.status,
                to: status,
              }),
            }
          })
          return ok(`Review ${status}.`)
        },
        `Review ${status}.`
      )
    }

    const adminSetUserStatus = async (userId: string, status: UserStatus, reason: string) => {
      const guard = requireAdmin()
      if (guard) return guard
      const invalid = checkUserStatus(me, state.users[userId], status, reason)
      if (invalid) return invalid

      return run(
        () => repo.setUserStatus(userId, status, reason),
        () => {
          setState((s) => {
            const target = s.users[userId]
            return {
              ...s,
              users: {
                ...s.users,
                [userId]: { ...target, status, statusReason: reason.trim() || undefined },
              },
              adminActions: logLocal(s, `user.${status}`, 'user', userId, target.username, reason, {
                from: target.status,
                to: status,
              }),
            }
          })
          return ok(`Account ${status}.`)
        },
        `Account ${status}.`
      )
    }

    const adminAdjustCredibility = async (userId: string, delta: number, reason: string) => {
      const guard = requireAdmin()
      if (guard) return guard
      const invalid = checkCredibility(state.users[userId], delta, reason)
      if (invalid) return invalid

      return run(
        () => repo.adjustCredibility(userId, delta, reason),
        () => {
          setState((s) => {
            const target = s.users[userId]
            return {
              ...s,
              users: {
                ...s.users,
                [userId]: enforceStatus({ ...target, credibility: target.credibility + delta }),
              },
              adminActions: logLocal(s, 'user.credibility', 'user', userId, target.username, reason, {
                delta,
                from: target.credibility,
                to: target.credibility + delta,
              }),
            }
          })
          return ok(`Credibility adjusted by ${delta > 0 ? '+' : ''}${delta}.`)
        },
        `Credibility adjusted by ${delta > 0 ? '+' : ''}${delta}.`
      )
    }

    const adminSetAdmin = async (userId: string, grant: boolean, reason: string) => {
      const guard = requireAdmin()
      if (guard) return guard
      const admins = Object.values(state.users).filter((u) => u.isAdmin)
      const invalid = checkAdminGrant(me, state.users[userId], grant, reason, admins)
      if (invalid) return invalid

      return run(
        () => repo.setAdmin(userId, grant, reason),
        () => {
          setState((s) => {
            const target = s.users[userId]
            return {
              ...s,
              users: { ...s.users, [userId]: { ...target, isAdmin: grant } },
              adminActions: logLocal(
                s,
                grant ? 'user.admin_granted' : 'user.admin_revoked',
                'user',
                userId,
                target.username,
                reason
              ),
            }
          })
          return ok(grant ? 'Admin rights granted.' : 'Admin rights revoked.')
        },
        grant ? 'Admin rights granted.' : 'Admin rights revoked.'
      )
    }

    const adminUpsertPlace = async (
      place: Partial<Place> & { name: string; lat: number; lng: number },
      reason: string
    ) => {
      const guard = requireAdmin()
      if (guard) return guard
      if (!place.name.trim()) return fail('A venue needs a name.')
      if (!Number.isFinite(place.lat) || Math.abs(place.lat) > 90) return fail('Latitude looks wrong.')
      if (!Number.isFinite(place.lng) || Math.abs(place.lng) > 180) return fail('Longitude looks wrong.')

      return run(
        () => repo.upsertPlace(place, reason),
        () => {
          setState((s) => {
            const editing = place.id ? s.places.find((p) => p.id === place.id) : undefined
            const next: Place = {
              id: place.id ?? `p-${Date.now()}`,
              name: place.name.trim(),
              cuisine: place.cuisine?.trim() || 'Food',
              area: place.area?.trim() || 'Kuala Lumpur',
              address: place.address?.trim() || '',
              lat: place.lat,
              lng: place.lng,
              priceBand: (place.priceBand ?? editing?.priceBand ?? 2) as Place['priceBand'],
              hidden: editing?.hidden ?? false,
            }
            return {
              ...s,
              places: editing ? s.places.map((p) => (p.id === next.id ? next : p)) : [...s.places, next],
              adminActions: logLocal(
                s,
                editing ? 'place.updated' : 'place.created',
                'place',
                next.id,
                next.name,
                reason
              ),
            }
          })
          return ok(place.id ? 'Venue updated.' : 'Venue added.')
        },
        place.id ? 'Venue updated.' : 'Venue added.'
      )
    }

    const adminSetPlaceHidden = async (placeId: string, hidden: boolean, reason: string) => {
      const guard = requireAdmin()
      if (guard) return guard
      if (hidden && !reason.trim()) return fail('A reason is required when hiding a venue.')

      return run(
        () => repo.setPlaceHidden(placeId, hidden, reason),
        () => {
          setState((s) => {
            const target = s.places.find((p) => p.id === placeId)
            return {
              ...s,
              places: s.places.map((p) => (p.id === placeId ? { ...p, hidden } : p)),
              adminActions: logLocal(
                s,
                hidden ? 'place.hidden' : 'place.restored',
                'place',
                placeId,
                target?.name ?? null,
                reason
              ),
            }
          })
          return ok(hidden ? 'Venue hidden.' : 'Venue restored.')
        },
        hidden ? 'Venue hidden.' : 'Venue restored.'
      )
    }

    const adminMergePlaces = async (fromId: string, intoId: string, reason: string) => {
      const guard = requireAdmin()
      if (guard) return guard
      if (fromId === intoId) return fail('Cannot merge a venue into itself.')
      if (!reason.trim()) return fail('A reason is required for a merge.')

      return run(
        () => repo.mergePlaces(fromId, intoId, reason),
        () => {
          setState((s) => {
            const src = s.places.find((p) => p.id === fromId)
            const dst = s.places.find((p) => p.id === intoId)
            if (!src || !dst) return s
            const targetAuthors = new Set(
              s.reviews.filter((r) => r.placeId === intoId).map((r) => r.authorId)
            )
            let moved = 0
            let removed = 0
            const reviews = s.reviews.map((r) => {
              if (r.placeId !== fromId) return r
              if (targetAuthors.has(r.authorId)) {
                removed += 1
                return { ...r, status: 'removed' as const, moderationReason: 'Duplicate review after venue merge' }
              }
              moved += 1
              return { ...r, placeId: intoId }
            })
            return {
              ...s,
              reviews,
              places: s.places.map((p) => (p.id === fromId ? { ...p, hidden: true, mergedInto: intoId } : p)),
              adminActions: logLocal(s, 'place.merged', 'place', fromId, src.name, reason, {
                into: intoId,
                into_name: dst.name,
                reviews_moved: moved,
                duplicates_removed: removed,
              }),
            }
          })
          return ok('Venues merged.')
        },
        'Venues merged.'
      )
    }

    const loadAdminUsers = async () => {
      if (!isAdmin) return
      if (mode !== 'cloud') {
        setAdminUsers(
          Object.values(state.users).map((u) => ({
            ...u,
            email: `${u.username.toLowerCase()}@prototype.local`,
            reviewCount: state.reviews.filter((r) => r.authorId === u.id).length,
          }))
        )
        return
      }
      try {
        setAdminUsers(await repo.listAdminUsers())
      } catch (e) {
        setError(readableError(e))
      }
    }

    /* ---------------------------------------------------------------
       Accounts

       Sign in:  username or email + password
       Register: email + password → 6-digit code → username

       Supabase Auth owns credentials and codes in cloud mode. Prototype
       mode reproduces the same steps against local state so the whole
       flow is walkable with nothing configured — including the seeded
       admin, whose password guards a browser-local sandbox rather than
       an account.
    ---------------------------------------------------------------- */

    const signIn = async (identifier: string, password: string): Promise<ActionResult> => {
      const ident = identifier.trim()
      if (!ident) return fail('Enter your username or email.')
      if (!password) return fail('Enter your password.')

      if (mode === 'cloud') {
        const sb = supabase()
        if (!sb) return fail('Cloud mode is off — no database configured.')
        let addr = ident
        if (!ident.includes('@')) {
          const { data, error: e } = await sb.rpc('email_for_login', { p_identifier: ident })
          if (e) return fail(readableError(e))
          if (!data) return fail('No account with that username.')
          addr = String(data)
        }
        const { error: e2 } = await sb.auth.signInWithPassword({ email: addr, password })
        // Deliberately vague: distinguishing "no such account" from "wrong
        // password" tells an attacker which addresses are worth guessing at.
        if (e2) return fail('That username or password is not right.')
        await refresh()
        setAuthPrompt(null)
        return ok('Signed in.')
      }

      const lower = ident.toLowerCase()
      const match = Object.values(state.users).find(
        (u) => u.username.toLowerCase() === lower || (state.emails[u.id] ?? '').toLowerCase() === lower
      )
      if (!match || state.passwords[match.id] !== password) {
        return fail('That username or password is not right.')
      }
      if (match.status === 'banned') return fail('That account is banned.')
      setState((s) => ({ ...s, currentUserId: match.id }))
      setAuthPrompt(null)
      return ok('Signed in.')
    }

    const register = async (email: string, password: string): Promise<ActionResult> => {
      const addr = email.trim().toLowerCase()
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) return fail('That does not look like an email address.')
      if (password.length < 8) return fail('Use at least 8 characters.')
      if (otp && Date.now() - otp.sentAt < OTP_RESEND_MS) {
        const wait = Math.ceil((OTP_RESEND_MS - (Date.now() - otp.sentAt)) / 1000)
        return fail(`Wait ${wait}s before asking for another code.`)
      }

      if (mode === 'cloud') {
        const sb = supabase()
        if (!sb) return fail('Cloud mode is off — no database configured.')
        const { error: e } = await sb.auth.signUp({ email: addr, password })
        if (e) return fail(e.message)
        setPendingPassword(password)
        setOtp({ email: addr, sentAt: Date.now(), attempts: 0 })
        return ok(`We sent a 6-digit code to ${addr}.`)
      }

      if (Object.values(state.emails).some((e) => e.toLowerCase() === addr)) {
        return fail('There is already an account on that address.')
      }
      const code = String(Math.floor(100000 + Math.random() * 900000))
      setPendingPassword(password)
      setOtp({ email: addr, sentAt: Date.now(), devCode: code, attempts: 0 })
      return ok(`Prototype mode: your code is ${code}`)
    }

    const requestOtp = async (email: string): Promise<ActionResult> => {
      const addr = email.trim().toLowerCase()
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) return fail('That does not look like an email address.')
      if (otp && Date.now() - otp.sentAt < OTP_RESEND_MS) {
        const wait = Math.ceil((OTP_RESEND_MS - (Date.now() - otp.sentAt)) / 1000)
        return fail(`Wait ${wait}s before asking for another code.`)
      }

      if (mode === 'cloud') {
        const sb = supabase()
        if (!sb) return fail('Cloud mode is off — no database configured.')
        const { error: e } = await sb.auth.signInWithOtp({ email: addr, options: { shouldCreateUser: true } })
        if (e) return fail(e.message)
        setOtp({ email: addr, sentAt: Date.now(), attempts: 0 })
        return ok(`We sent a 6-digit code to ${addr}.`)
      }

      // Prototype mode: no mail server exists, so the code is generated
      // here and shown on screen. The rest of the flow is identical.
      const code = String(Math.floor(100000 + Math.random() * 900000))
      setOtp({ email: addr, sentAt: Date.now(), devCode: code, attempts: 0 })
      return ok(`Prototype mode: your code is ${code}`)
    }

    const verifyOtp = async (code: string): Promise<ActionResult & { needsUsername?: boolean }> => {
      const token = code.replace(/\D/g, '')
      if (!otp) return fail('Ask for a code first.')
      if (token.length !== 6) return fail('Enter the 6-digit code.')
      if (Date.now() - otp.sentAt > OTP_TTL_MS) return fail('That code has expired. Ask for a new one.')
      if (otp.attempts >= 5) return fail('Too many attempts. Ask for a new code.')

      if (mode === 'cloud') {
        const sb = supabase()
        if (!sb) return fail('Cloud mode is off.')
        const { error: e } = await sb.auth.verifyOtp({ email: otp.email, token, type: 'email' })
        if (e) {
          setOtp({ ...otp, attempts: otp.attempts + 1 })
          return fail(e.message)
        }
        const exists = await repo.hasProfile()
        setOtp(null)
        await refresh()
        setNeedsUsername(!exists)
        return { ok: true, message: exists ? 'Signed in.' : 'Email verified.', needsUsername: !exists }
      }

      if (token !== otp.devCode) {
        setOtp({ ...otp, attempts: otp.attempts + 1 })
        return fail(`That code is not right. ${4 - otp.attempts} attempts left.`)
      }
      const existing = Object.values(state.users).find(
        (u) => u.username.toLowerCase() === otp.email.split('@')[0].toLowerCase()
      )
      if (existing) {
        setState((s) => ({ ...s, currentUserId: existing.id }))
        setOtp(null)
        return { ok: true, message: 'Signed in.', needsUsername: false }
      }
      setNeedsUsername(true)
      return { ok: true, message: 'Email verified.', needsUsername: true }
    }

    const completeRegistration = async (username: string): Promise<ActionResult> => {
      const name = username.trim()
      if (!/^[A-Za-z0-9_]{3,24}$/.test(name)) {
        return fail('3–24 characters, letters, numbers and underscores only.')
      }
      if (Object.values(state.users).some((u) => u.username.toLowerCase() === name.toLowerCase())) {
        return fail('That username is taken.')
      }

      if (mode === 'cloud') {
        try {
          await repo.ensureProfile(name)
          await refresh()
          setNeedsUsername(false)
          setOtp(null)
          setPendingPassword(null)
          setAuthPrompt(null)
          return ok('Account ready.')
        } catch (e) {
          return fail(readableError(e))
        }
      }

      const email = otp?.email ?? ''
      const id = `u-${Date.now()}`
      const password = pendingPassword
      setState((s) => ({
        ...s,
        passwords: password ? { ...s.passwords, [id]: password } : s.passwords,
        emails: email ? { ...s.emails, [id]: email } : s.emails,
        users: {
          ...s.users,
          [id]: {
            id,
            username: name,
            joinedAt: new Date().toISOString(),
            credibility: 0,
            verifiedReviews: 0,
            upvotesReceived: 0,
            downvotesReceived: 0,
            status: 'active',
            isAdmin: LOCAL_ADMIN_ALLOWLIST.includes(email),
          },
        },
        currentUserId: id,
      }))
      setNeedsUsername(false)
      setOtp(null)
      setPendingPassword(null)
      setAuthPrompt(null)
      return ok('Account ready.')
    }

    const cancelOtp = () => {
      setOtp(null)
      setNeedsUsername(false)
      setPendingPassword(null)
    }

    /* Guests read everything and write nothing. Rather than disabling the
       controls — which reads as "broken" — the action is attempted, and
       this catches it and explains what is needed. */
    const requireAccount = (intent: string) => {
      if (!isGuest) return true
      setAuthPrompt({
        intent,
        returnTo: typeof window !== 'undefined' ? window.location.pathname : '/',
      })
      return false
    }

    const dismissAuthPrompt = () => setAuthPrompt(null)

    // Prototype-only affordances; inert in cloud mode where identity is real.
    const completeWelcome = () => setState((s) => ({ ...s, onboarded: true }))
    const setCategory = (id: string) => setState((s) => ({ ...s, category: id }))
    const restartOnboarding = () => setState((s) => ({ ...s, onboarded: false, category: null }))

    const switchUser = (userId: string) => {
      if (mode === 'cloud') return
      setState((s) => ({ ...s, currentUserId: userId }))
    }

    const reset = () => {
      if (mode === 'cloud') return
      try {
        window.localStorage.removeItem(STORAGE_KEY)
      } catch {}
      setState(localSeed())
    }

    const signOut = async () => {
      if (mode === 'cloud') {
        await supabase()?.auth.signOut()
        await refresh()
      } else {
        // Prototype mode has no session to end, so signing out just drops
        // the current identity. The account switcher on the profile page
        // is how you get back to a seeded persona.
        setState((s) => ({ ...s, currentUserId: 'guest' }))
      }
      setOtp(null)
      setNeedsUsername(false)
      setAdminUsers(null)
      setPendingPassword(null)
      setAuthPrompt(null)
    }

    return {
      ...state,
      me,
      ready,
      mode,
      isGuest,
      isAdmin,
      error,
      reviewsFor,
      liveReviewsFor,
      visiblePlaces,
      myVote,
      castVote,
      submitReview,
      previewAudit,
      adminUsers,
      loadAdminUsers,
      adminSetReviewStatus,
      adminSetUserStatus,
      adminAdjustCredibility,
      adminSetAdmin,
      adminUpsertPlace,
      adminSetPlaceHidden,
      adminMergePlaces,
      otp,
      signIn,
      register,
      requestOtp,
      verifyOtp,
      completeRegistration,
      cancelOtp,
      needsUsername,
      authPrompt,
      requireAccount,
      dismissAuthPrompt,
      switchUser,
      reset,
      refresh,
      signOut,
      completeWelcome,
      setCategory,
      restartOnboarding,
    }
  }, [state, ready, mode, error, refresh, adminUsers, otp, needsUsername, authPrompt, pendingPassword])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
