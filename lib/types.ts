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
  isAdmin?: boolean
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
  heldReason?: string
}

export interface Vote {
  reviewId: string
  voterId: string
  value: 1 | -1
}
