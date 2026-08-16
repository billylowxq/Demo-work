import type { Review, Tier, User } from './types'

/* ---------------------------------------------------------------
   Credibility tiers
   A user's tier decides how much their rating moves a venue score.
   Newcomers are deliberately worth LESS than one full vote: new
   accounts are where abuse lives, so a farm of fresh accounts has
   to be expensive rather than free.
---------------------------------------------------------------- */

export const TIERS: {
  id: Tier
  label: string
  min: number
  weight: number
  accent: string
}[] = [
  { id: 'newcomer', label: 'Newcomer', min: 0, weight: 0.5, accent: '#8b95a3' },
  { id: 'regular', label: 'Regular', min: 50, weight: 1.0, accent: '#3d6fa8' },
  { id: 'trusted', label: 'Trusted', min: 200, weight: 1.75, accent: '#2e7d4f' },
  { id: 'connoisseur', label: 'Connoisseur', min: 600, weight: 2.5, accent: '#c08b3e' },
  { id: 'elite', label: 'Honest Elite', min: 1500, weight: 3.0, accent: '#c0392b' },
]

export const POINTS = {
  reviewLive: 10,
  firstReviewBonus: 5,
  upvoteReceived: 2,
  downvoteReceived: -3,
  reviewRemoved: -25,
}

export const RESTRICT_BELOW = -20
export const SUSPEND_BELOW = -50

export function tierFor(credibility: number) {
  let out = TIERS[0]
  for (const t of TIERS) if (credibility >= t.min) out = t
  return out
}

/** Weight a user's review carries. Restricted users are heavily discounted
 *  rather than erased — their history stays visible, it just stops steering. */
export function weightFor(user: Pick<User, 'credibility' | 'status'>) {
  if (user.status === 'banned' || user.status === 'suspended') return 0
  if (user.status === 'restricted') return 0.25
  return tierFor(user.credibility).weight
}

/** Can this user cast a downvote? Gated at Regular tier so a swarm of
 *  fresh accounts cannot bury anyone. */
export function canDownvote(user: Pick<User, 'credibility' | 'status'>) {
  return user.status === 'active' && user.credibility >= 50
}

export function canReview(user: Pick<User, 'status'>) {
  return user.status === 'active'
}

/* ---------------------------------------------------------------
   Venue scoring — credibility-weighted, with a Bayesian prior so a
   venue with two glowing reviews cannot outrank one with two hundred
   good ones. This is the Tabelog lesson.
---------------------------------------------------------------- */

/* Prior strength is the most sensitive knob in the product.
   Too weak and a venue with two friendly reviews tops the chart.
   Too strong and every venue converges on the global mean — which
   reproduces exactly the "everything is 4.3" flattening this app
   exists to fix. 4 keeps single-review venues honest while letting
   three or four credible reviews actually move the number. */
export const PRIOR_STRENGTH = 4
export const GLOBAL_MEAN = 3.4

export interface ScoreBreakdown {
  honestScore: number
  rawAverage: number
  reviewCount: number
  weightedVolume: number
  confident: boolean
}

export function scorePlace(
  reviews: Review[],
  users: Record<string, User>,
  opts: { prior?: number; mean?: number } = {}
): ScoreBreakdown {
  const prior = opts.prior ?? PRIOR_STRENGTH
  const mean = opts.mean ?? GLOBAL_MEAN
  const live = reviews.filter((r) => r.status === 'live')

  if (live.length === 0) {
    return {
      honestScore: 0,
      rawAverage: 0,
      reviewCount: 0,
      weightedVolume: 0,
      confident: false,
    }
  }

  let weightedSum = 0
  let weightTotal = 0
  let rawSum = 0

  for (const r of live) {
    const author = users[r.authorId]
    const w = author ? weightFor(author) : 0.5
    weightedSum += w * r.rating
    weightTotal += w
    rawSum += r.rating
  }

  const honest = (prior * mean + weightedSum) / (prior + weightTotal)

  return {
    honestScore: Math.round(honest * 10) / 10,
    rawAverage: Math.round((rawSum / live.length) * 10) / 10,
    reviewCount: live.length,
    weightedVolume: Math.round(weightTotal * 10) / 10,
    confident: weightTotal >= prior,
  }
}

/** Sort reviews by usefulness, not recency: net votes weighted by author
 *  credibility, with a mild recency nudge so the top never calcifies. */
export function rankReviews(reviews: Review[], users: Record<string, User>) {
  const now = Date.now()
  return [...reviews].sort((a, b) => helpful(b) - helpful(a))

  function helpful(r: Review) {
    const author = users[r.authorId]
    const w = author ? weightFor(author) : 0.5
    const net = r.upvotes - r.downvotes
    const ageDays = (now - new Date(r.createdAt).getTime()) / 86_400_000
    const recency = Math.max(0, 6 - ageDays * 0.25)
    return net * w + recency
  }
}

export function applyVoteToAuthor(author: User, value: 1 | -1): User {
  const credibility =
    author.credibility + (value === 1 ? POINTS.upvoteReceived : POINTS.downvoteReceived)
  const next: User = {
    ...author,
    credibility,
    upvotesReceived: author.upvotesReceived + (value === 1 ? 1 : 0),
    downvotesReceived: author.downvotesReceived + (value === -1 ? 1 : 0),
  }
  return enforceStatus(next)
}

/** Status follows credibility automatically, but never un-bans: an admin
 *  ban outranks the arithmetic. */
export function enforceStatus(user: User): User {
  if (user.status === 'banned') return user
  if (user.credibility < SUSPEND_BELOW) return { ...user, status: 'suspended' }
  if (user.credibility < RESTRICT_BELOW) return { ...user, status: 'restricted' }
  if (user.status === 'restricted' || user.status === 'suspended') {
    return user.credibility >= 0 ? { ...user, status: 'active' } : user
  }
  return user
}
