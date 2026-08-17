export type Tier = 'newcomer' | 'regular' | 'trusted' | 'connoisseur' | 'elite'

export type UserStatus = 'active' | 'restricted' | 'suspended' | 'banned'

export type ReviewStatus = 'live' | 'held' | 'rejected' | 'removed'

export interface User {
  id: string
  username: string
  joinedAt: string
  credibility: number
  verifiedReviews: number
  upvotesReceived: number
  downvotesReceived: number
  status: UserStatus
  statusReason?: string
  isAdmin?: boolean
}

/** A user as the admin console sees them. Email is deliberately absent
 *  from `User`: it lives in auth.users, which the browser's role cannot
 *  read, and only reaches the client through admin_list_users(). */
export interface AdminUser extends User {
  email: string | null
  reviewCount: number
}

export interface Place {
  id: string
  name: string
  cuisine: string
  area: string
  address: string
  lat: number
  lng: number
  priceBand: 1 | 2 | 3 | 4
  hidden?: boolean
  mergedInto?: string | null
}

export interface Review {
  id: string
  placeId: string
  authorId: string
  rating: number
  body: string
  status: ReviewStatus
  auditScore: number
  createdAt: string
  upvotes: number
  downvotes: number
  /** Why the audit gate held it — written by the gate, not by a human. */
  heldReason?: string
  /** Why a moderator moved it — written by a human, always required. */
  moderationReason?: string
  moderatedBy?: string
  moderatedAt?: string
}

export interface Vote {
  reviewId: string
  voterId: string
  value: 1 | -1
}

export type AdminTargetType = 'review' | 'user' | 'place' | 'system'

export interface AdminAction {
  id: number
  actorId: string | null
  actorName: string
  action: string
  targetType: AdminTargetType
  targetId: string | null
  targetLabel: string | null
  reason: string | null
  meta: Record<string, unknown>
  createdAt: string
}

/** Every admin call returns this rather than throwing, because the
 *  database refuses things the UI cannot predict — a missing reason, the
 *  last-admin guard — and those refusals are worth showing verbatim. */
export interface ActionResult {
  ok: boolean
  message: string
}
