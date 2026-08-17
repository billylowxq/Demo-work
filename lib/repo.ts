import { supabase } from './supabase/client'
import type {
  AdminAction, AdminUser, Place, Review, ReviewStatus, User, UserStatus, Vote,
} from './types'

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
    hidden: Boolean(r.hidden),
    mergedInto: r.merged_into ? String(r.merged_into) : null,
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
    statusReason: r.status_reason ? String(r.status_reason) : undefined,
    isAdmin: Boolean(r.is_admin),
  }
}

export function toAdminUser(r: Row): AdminUser {
  return {
    ...toUser(r),
    email: r.email ? String(r.email) : null,
    reviewCount: Number(r.review_count ?? 0),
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
    moderationReason: r.moderation_reason ? String(r.moderation_reason) : undefined,
    moderatedBy: r.moderated_by ? String(r.moderated_by) : undefined,
    moderatedAt: r.moderated_at ? String(r.moderated_at) : undefined,
  }
}

export function toAdminAction(r: Row): AdminAction {
  return {
    id: Number(r.id),
    actorId: r.actor_id ? String(r.actor_id) : null,
    actorName: String(r.actor_name ?? 'unknown'),
    action: String(r.action),
    targetType: (r.target_type as AdminAction['targetType']) ?? 'system',
    targetId: r.target_id ? String(r.target_id) : null,
    targetLabel: r.target_label ? String(r.target_label) : null,
    reason: r.reason ? String(r.reason) : null,
    meta: (r.meta as Record<string, unknown>) ?? {},
    createdAt: String(r.created_at),
  }
}

export interface Snapshot {
  places: Place[]
  users: Record<string, User>
  reviews: Review[]
  votes: Vote[]
  meId: string | null
  /** Empty for everyone but admins — RLS returns no rows to anyone else. */
  adminActions: AdminAction[]
}

/** Pull everything the client needs in one round trip set.
 *  Fine at test scale; paginate places and reviews before real traffic. */
export async function loadSnapshot(): Promise<Snapshot | null> {
  const sb = supabase()
  if (!sb) return null

  const { data: auth } = await sb.auth.getUser()
  const meId = auth.user?.id ?? null

  const [placesRes, profilesRes, reviewsRes, actionsRes] = await Promise.all([
    sb.from('places').select('*').order('name').limit(1000),
    sb.from('profiles').select('*').order('credibility', { ascending: false }).limit(500),
    sb.from('reviews').select('*').order('created_at', { ascending: false }).limit(1000),
    // Returns zero rows for non-admins by policy rather than by error, so
    // this is safe to request unconditionally.
    sb.from('admin_actions').select('*').order('id', { ascending: false }).limit(300),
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
    adminActions: (actionsRes.data ?? []).map(toAdminAction),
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

/* ---------------------------------------------------------------
   Admin operations.

   Every one of these is an RPC, not a table write. The client role has
   no update grant on reviews, profiles or places at all — the functions
   check the caller's admin flag in Postgres and write the audit row in
   the same transaction, so there is no way to moderate without being an
   admin and no way to moderate without leaving a record.

   Note there is no service-role key anywhere in the app. A key that
   bypasses RLS in browser-reachable code turns any bug in a route
   handler into total compromise; doing it this way, the worst a bug can
   do is ask the database for something it will refuse.
---------------------------------------------------------------- */

async function rpc(name: string, args: Record<string, unknown>) {
  const sb = supabase()
  if (!sb) throw new Error('Cloud mode is off — no database configured.')
  const { data, error } = await sb.rpc(name, args)
  if (error) throw new Error(error.message)
  return data
}

export const setReviewStatus = (reviewId: string, status: ReviewStatus, reason?: string) =>
  rpc('admin_set_review_status', { p_review: reviewId, p_status: status, p_reason: reason ?? null })

export const setUserStatus = (userId: string, status: UserStatus, reason?: string) =>
  rpc('admin_set_user_status', { p_user: userId, p_status: status, p_reason: reason ?? null })

export const adjustCredibility = (userId: string, delta: number, reason: string) =>
  rpc('admin_adjust_credibility', { p_user: userId, p_delta: delta, p_reason: reason })

export const setAdmin = (userId: string, isAdmin: boolean, reason: string) =>
  rpc('admin_set_admin', { p_user: userId, p_is_admin: isAdmin, p_reason: reason })

export const upsertPlace = (place: Partial<Place> & { name: string; lat: number; lng: number }, reason?: string) =>
  rpc('admin_upsert_place', {
    p_id: place.id ?? null,
    p_name: place.name,
    p_cuisine: place.cuisine ?? null,
    p_area: place.area ?? null,
    p_address: place.address ?? null,
    p_lat: place.lat,
    p_lng: place.lng,
    p_price_band: place.priceBand ?? 2,
    p_reason: reason ?? null,
  })

export const setPlaceHidden = (placeId: string, hidden: boolean, reason?: string) =>
  rpc('admin_set_place_hidden', { p_place: placeId, p_hidden: hidden, p_reason: reason ?? null })

export const mergePlaces = (fromId: string, intoId: string, reason: string) =>
  rpc('admin_merge_places', { p_from: fromId, p_into: intoId, p_reason: reason })

export async function listAdminUsers(): Promise<AdminUser[]> {
  const data = (await rpc('admin_list_users', {})) as Row[] | null
  return (data ?? []).map(toAdminUser)
}

/* ---------------------------------------------------------------
   Registration
---------------------------------------------------------------- */

export async function ensureProfile(username: string) {
  const sb = supabase()
  if (!sb) return
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) throw new Error('Not signed in')

  // The database decides admin status from the allowlist and rejects a
  // bad username; the client only supplies the name.
  const { error } = await sb.rpc('ensure_profile', { p_username: username })
  if (error) throw new Error(error.message)
}

export async function hasProfile(): Promise<boolean> {
  const sb = supabase()
  if (!sb) return false
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) return false
  const { data } = await sb.from('profiles').select('id').eq('id', auth.user.id).maybeSingle()
  return Boolean(data)
}
