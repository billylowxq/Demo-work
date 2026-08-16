import { supabase } from './supabase/client'
import type { Place, Review, User, Vote } from './types'

/* Mapping between database snake_case and the app's camelCase shapes.
   Kept in one place so the UI never sees a database column name. */

type Row = Record<string, unknown>

export function toPlace(r: Row): Place {
  return {
    id: String(r.id),
    name: String(r.name),
    cuisine: String(r.cuisine ?? 'Food'),
    area: String(r.area ?? 'Kuala Lumpur'),
    address: String(r.address ?? ''),
    lat: Number(r.lat),
    lng: Number(r.lng),
    priceBand: (Number(r.price_band) || 2) as Place['priceBand'],
  }
}

export function toUser(r: Row): User {
  return {
    id: String(r.id),
    username: String(r.username),
    joinedAt: String(r.created_at ?? ''),
    credibility: Number(r.credibility ?? 0),
    verifiedReviews: Number(r.verified_reviews ?? 0),
    upvotesReceived: Number(r.upvotes_received ?? 0),
    downvotesReceived: Number(r.downvotes_received ?? 0),
    status: (r.status as User['status']) ?? 'active',
    isAdmin: Boolean(r.is_admin),
  }
}

export function toReview(r: Row): Review {
  return {
    id: String(r.id),
    placeId: String(r.place_id),
    authorId: String(r.author_id),
    rating: Number(r.rating),
    body: String(r.body),
    status: (r.status as Review['status']) ?? 'live',
    auditScore: Number(r.audit_score ?? 0),
    createdAt: String(r.created_at),
    upvotes: Number(r.upvotes ?? 0),
    downvotes: Number(r.downvotes ?? 0),
    heldReason: r.held_reason ? String(r.held_reason) : undefined,
  }
}

export interface Snapshot {
  places: Place[]
  users: Record<string, User>
  reviews: Review[]
  votes: Vote[]
  meId: string | null
}

/** Pull everything the client needs in one round trip set.
 *  Fine at test scale; paginate places and reviews before real traffic. */
export async function loadSnapshot(): Promise<Snapshot | null> {
  const sb = supabase()
  if (!sb) return null

  const { data: auth } = await sb.auth.getUser()
  const meId = auth.user?.id ?? null

  const [placesRes, profilesRes, reviewsRes] = await Promise.all([
    sb.from('places').select('*').order('name').limit(1000),
    sb.from('profiles').select('*').order('credibility', { ascending: false }).limit(500),
    sb.from('reviews').select('*').order('created_at', { ascending: false }).limit(1000),
  ])

  if (placesRes.error) throw placesRes.error
  if (profilesRes.error) throw profilesRes.error
  if (reviewsRes.error) throw reviewsRes.error

  let votes: Vote[] = []
  if (meId) {
    const { data } = await sb.from('votes').select('*').eq('voter_id', meId)
    votes = (data ?? []).map((v: Row) => ({
      reviewId: String(v.review_id),
      voterId: String(v.voter_id),
      value: Number(v.value) as 1 | -1,
    }))
  }

  return {
    places: (placesRes.data ?? []).map(toPlace),
    users: Object.fromEntries((profilesRes.data ?? []).map((p: Row) => [String(p.id), toUser(p)])),
    reviews: (reviewsRes.data ?? []).map(toReview),
    votes,
    meId,
  }
}

export async function insertReview(input: {
  placeId: string
  rating: number
  body: string
  status: 'live' | 'held'
  auditScore: number
  heldReason?: string
}) {
  const sb = supabase()
  if (!sb) return
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) throw new Error('Not signed in')

  const { error } = await sb.from('reviews').insert({
    place_id: input.placeId,
    author_id: auth.user.id,
    rating: input.rating,
    body: input.body,
    status: input.status,
    audit_score: input.auditScore,
    held_reason: input.heldReason ?? null,
  })
  if (error) throw error
}

/** Vote writes are deliberately thin: the database trigger owns every
 *  counter and credibility change, so the client cannot desync the board. */
export async function writeVote(reviewId: string, value: 1 | -1, existing: 1 | -1 | 0) {
  const sb = supabase()
  if (!sb) return
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) throw new Error('Not signed in')

  if (existing === value) {
    const { error } = await sb.from('votes').delete().match({ review_id: reviewId, voter_id: auth.user.id })
    if (error) throw error
    return
  }

  const { error } = await sb
    .from('votes')
    .upsert({ review_id: reviewId, voter_id: auth.user.id, value }, { onConflict: 'review_id,voter_id' })
  if (error) throw error
}

export async function setReviewStatus(reviewId: string, status: Review['status']) {
  const sb = supabase()
  if (!sb) return
  const { error } = await sb.from('reviews').update({ status }).eq('id', reviewId)
  if (error) throw error
}

export async function banUser(userId: string) {
  const sb = supabase()
  if (!sb) return
  const { error } = await sb.from('profiles').update({ status: 'banned' }).eq('id', userId)
  if (error) throw error
}

export async function ensureProfile(username: string) {
  const sb = supabase()
  if (!sb) return
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) return

  const { data: existing } = await sb.from('profiles').select('id').eq('id', auth.user.id).maybeSingle()
  if (existing) return

  const { error } = await sb.from('profiles').insert({ id: auth.user.id, username })
  if (error) throw error
}
