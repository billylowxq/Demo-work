'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { PLACES, REVIEWS, USERS, CURRENT_USER_ID } from './demo-data'
import type { Place, Review, User, Vote } from './types'
import { auditReview, type AuditResult } from './audit'
import { POINTS, applyVoteToAuthor, enforceStatus } from './scoring'
import { CLOUD_ENABLED, supabase } from './supabase/client'
import * as repo from './repo'

const STORAGE_KEY = 'honest-app:v1'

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

interface State {
  users: Record<string, User>
  places: Place[]
  reviews: Review[]
  votes: Vote[]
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
  error: string | null
  reviewsFor: (placeId: string) => Review[]
  liveReviewsFor: (placeId: string) => Review[]
  myVote: (reviewId: string) => 1 | -1 | 0
  castVote: (reviewId: string, value: 1 | -1) => void
  submitReview: (placeId: string, rating: number, body: string) => AuditResult
  previewAudit: (placeId: string, body: string) => AuditResult
  adminSetStatus: (reviewId: string, status: Review['status']) => void
  adminBan: (userId: string) => void
  switchUser: (userId: string) => void
  reset: () => void
  refresh: () => Promise<void>
  signIn: (email: string) => Promise<{ ok: boolean; message: string }>
  signOut: () => Promise<void>
  completeWelcome: () => void
  setCategory: (id: string) => void
  restartOnboarding: () => void
}

const StoreContext = createContext<Ctx | null>(null)

function localSeed(): State {
  return {
    users: Object.fromEntries(USERS.map((u) => [u.id, u])),
    places: PLACES,
    reviews: REVIEWS,
    votes: [],
    currentUserId: CURRENT_USER_ID,
    onboarded: false,
    category: null,
  }
}

function emptyState(): State {
  return {
    users: {},
    places: [],
    reviews: [],
    votes: [],
    currentUserId: 'guest',
    onboarded: false,
    category: null,
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const mode: 'local' | 'cloud' = CLOUD_ENABLED ? 'cloud' : 'local'
  const [state, setState] = useState<State>(() => (CLOUD_ENABLED ? emptyState() : localSeed()))
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
        currentUserId: snap.meId ?? 'guest',
      }))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the database')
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
            // Places always come from source, never from stale storage, so
            // seed changes are picked up without the user clearing state.
            setState({ ...localSeed(), ...parsed, places: PLACES })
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
      const { users, reviews, votes, currentUserId, onboarded, category } = state
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ users, reviews, votes, currentUserId, onboarded, category })
      )
    } catch {
      /* quota — non-fatal for a prototype */
    }
  }, [state, ready, mode])

  const value = useMemo<Ctx>(() => {
    const isGuest = mode === 'cloud' && state.currentUserId === 'guest'
    const me = state.users[state.currentUserId] ?? GUEST

    const reviewsFor = (placeId: string) => state.reviews.filter((r) => r.placeId === placeId)
    const liveReviewsFor = (placeId: string) =>
      state.reviews.filter((r) => r.placeId === placeId && r.status === 'live')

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
          .catch((e) => setError(e instanceof Error ? e.message : 'Could not save review'))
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
      if (mode === 'cloud') {
        repo
          .writeVote(reviewId, value, myVote(reviewId))
          .then(refresh)
          .catch((e) => setError(e instanceof Error ? e.message : 'Could not record vote'))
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

    const adminSetStatus = (reviewId: string, status: Review['status']) => {
      if (mode === 'cloud') {
        repo
          .setReviewStatus(reviewId, status)
          .then(refresh)
          .catch((e) => setError(e instanceof Error ? e.message : 'Could not update review'))
        return
      }

      setState((s) => {
        const review = s.reviews.find((r) => r.id === reviewId)
        if (!review) return s
        const users = { ...s.users }
        const author = users[review.authorId]

        if (status === 'removed' && review.status !== 'removed') {
          users[review.authorId] = enforceStatus({
            ...author,
            credibility: author.credibility + POINTS.reviewRemoved,
          })
        }
        if (status === 'live' && review.status === 'held') {
          users[review.authorId] = enforceStatus({
            ...author,
            credibility: author.credibility + POINTS.reviewLive,
            verifiedReviews: author.verifiedReviews + 1,
          })
        }

        return { ...s, users, reviews: s.reviews.map((r) => (r.id === reviewId ? { ...r, status } : r)) }
      })
    }

    const adminBan = (userId: string) => {
      if (mode === 'cloud') {
        repo
          .banUser(userId)
          .then(refresh)
          .catch((e) => setError(e instanceof Error ? e.message : 'Could not ban user'))
        return
      }
      setState((s) => ({ ...s, users: { ...s.users, [userId]: { ...s.users[userId], status: 'banned' } } }))
    }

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

    const signIn = async (email: string) => {
      const sb = supabase()
      if (!sb) return { ok: false, message: 'Cloud mode is off — no database configured.' }
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined },
      })
      return error
        ? { ok: false, message: error.message }
        : { ok: true, message: 'Check your email for a sign-in link.' }
    }

    const signOut = async () => {
      await supabase()?.auth.signOut()
      await refresh()
    }

    return {
      ...state,
      me,
      ready,
      mode,
      isGuest,
      error,
      reviewsFor,
      liveReviewsFor,
      myVote,
      castVote,
      submitReview,
      previewAudit,
      adminSetStatus,
      adminBan,
      switchUser,
      reset,
      refresh,
      signIn,
      signOut,
      completeWelcome,
      setCategory,
      restartOnboarding,
    }
  }, [state, ready, mode, error, refresh])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
