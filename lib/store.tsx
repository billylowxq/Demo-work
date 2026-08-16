'use client'

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { PLACES, REVIEWS, USERS, CURRENT_USER_ID } from './demo-data'
import type { Place, Review, User, Vote } from './types'
import { auditReview, type AuditResult } from './audit'
import { POINTS, applyVoteToAuthor, enforceStatus } from './scoring'

const STORAGE_KEY = 'honest-app:v1'

interface State {
  users: Record<string, User>
  reviews: Review[]
  votes: Vote[]
  currentUserId: string
}

interface Ctx extends State {
  places: Place[]
  me: User
  ready: boolean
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
}

const StoreContext = createContext<Ctx | null>(null)

function initialState(): State {
  return {
    users: Object.fromEntries(USERS.map((u) => [u.id, u])),
    reviews: REVIEWS,
    votes: [],
    currentUserId: CURRENT_USER_ID,
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initialState)
  const [ready, setReady] = useState(false)

  // Hydrate after mount so server and client markup match.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) setState(JSON.parse(raw) as State)
    } catch {
      /* corrupt payload — fall back to seed */
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* quota — non-fatal for a prototype */
    }
  }, [state, ready])

  const value = useMemo<Ctx>(() => {
    const me = state.users[state.currentUserId]

    const reviewsFor = (placeId: string) => state.reviews.filter((r) => r.placeId === placeId)
    const liveReviewsFor = (placeId: string) =>
      state.reviews.filter((r) => r.placeId === placeId && r.status === 'live')

    const myVote = (reviewId: string) => {
      const v = state.votes.find((x) => x.reviewId === reviewId && x.voterId === state.currentUserId)
      return (v?.value ?? 0) as 1 | -1 | 0
    }

    function buildContext(placeId: string) {
      const mine = state.reviews
        .filter((r) => r.authorId === state.currentUserId)
        .map((r) => r.body)
      const venue = state.reviews
        .filter((r) => r.placeId === placeId && r.authorId !== state.currentUserId)
        .map((r) => r.body)
      const today = new Date().toDateString()
      const reviewsToday = state.reviews.filter(
        (r) => r.authorId === state.currentUserId && new Date(r.createdAt).toDateString() === today
      ).length
      return { authorHistory: mine, venueReviews: venue, reviewsToday }
    }

    const previewAudit = (placeId: string, body: string) => auditReview(body, buildContext(placeId))

    const submitReview = (placeId: string, rating: number, body: string) => {
      const result = auditReview(body, buildContext(placeId))
      if (result.verdict === 'reject') return result

      setState((s) => {
        const status: Review['status'] = result.verdict === 'pass' ? 'live' : 'held'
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
          heldReason:
            status === 'held'
              ? result.signals.find((x) => x.severity === 'fail' || x.severity === 'warn')?.detail
              : undefined,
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
      setState((s) => {
        const review = s.reviews.find((r) => r.id === reviewId)
        if (!review || review.authorId === s.currentUserId) return s

        const existing = s.votes.find((v) => v.reviewId === reviewId && v.voterId === s.currentUserId)
        const votes = s.votes.filter((v) => !(v.reviewId === reviewId && v.voterId === s.currentUserId))
        const users = { ...s.users }
        const author = users[review.authorId]
        let up = review.upvotes
        let down = review.downvotes
        let updated = author

        // Undo the previous vote's effect first.
        if (existing) {
          if (existing.value === 1) {
            up -= 1
            updated = { ...updated, credibility: updated.credibility - POINTS.upvoteReceived, upvotesReceived: updated.upvotesReceived - 1 }
          } else {
            down -= 1
            updated = { ...updated, credibility: updated.credibility - POINTS.downvoteReceived, downvotesReceived: updated.downvotesReceived - 1 }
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

        return {
          ...s,
          users,
          reviews: s.reviews.map((r) => (r.id === reviewId ? { ...r, status } : r)),
        }
      })
    }

    const adminBan = (userId: string) => {
      setState((s) => ({
        ...s,
        users: { ...s.users, [userId]: { ...s.users[userId], status: 'banned' } },
      }))
    }

    const switchUser = (userId: string) => setState((s) => ({ ...s, currentUserId: userId }))

    const reset = () => {
      try {
        window.localStorage.removeItem(STORAGE_KEY)
      } catch {}
      setState(initialState())
    }

    return {
      ...state,
      places: PLACES,
      me,
      ready,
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
    }
  }, [state, ready])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
