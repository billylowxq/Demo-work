import type { ActionResult, Review, ReviewStatus, User, UserStatus } from './types'

/* The admin rules, written once.
 *
 * These are the same rules supabase/schema.sql enforces in Postgres. They
 * are duplicated here for two reasons, and neither is "so the client can
 * decide": the console can refuse an obviously invalid action without a
 * round trip, and prototype mode — which has no database at all — behaves
 * identically to production instead of being a permissive fake.
 *
 * The database remains the authority. Every function below has a matching
 * `raise exception` in schema.sql, and scripts/test-rls.sh proves the
 * Postgres side refuses these cases even when the client does not.
 */

export const CREDIBILITY_ADJUST_CAP = 5000

const clean = (s: string | undefined | null) => (s ?? '').trim()

export function reasonRequired(reason: string | undefined, what: string): ActionResult | null {
  return clean(reason) ? null : { ok: false, message: `A reason is required ${what}.` }
}

export function checkReviewStatus(
  review: Review | undefined,
  next: ReviewStatus,
  reason: string | undefined
): ActionResult | null {
  if (!review) return { ok: false, message: 'Review not found.' }
  if (review.status === next) return { ok: false, message: `Already ${next}.` }
  if (next === 'removed' || next === 'rejected') {
    return reasonRequired(reason, 'when removing or rejecting')
  }
  return null
}

export function checkUserStatus(
  actor: User,
  target: User | undefined,
  next: UserStatus,
  reason: string | undefined
): ActionResult | null {
  if (!target) return { ok: false, message: 'User not found.' }
  if (target.id === actor.id) {
    return { ok: false, message: 'You cannot change your own account status.' }
  }
  if (target.isAdmin) {
    return { ok: false, message: "Remove admin rights before changing another admin's status." }
  }
  if (target.status === next) return { ok: false, message: `Already ${next}.` }
  if (next !== 'active') {
    return reasonRequired(reason, 'when restricting, suspending or banning')
  }
  return null
}

export function checkCredibility(
  target: User | undefined,
  delta: number,
  reason: string | undefined
): ActionResult | null {
  if (!target) return { ok: false, message: 'User not found.' }
  if (!Number.isFinite(delta) || delta === 0) {
    return { ok: false, message: 'Adjustment cannot be zero.' }
  }
  if (Math.abs(delta) > CREDIBILITY_ADJUST_CAP) {
    return { ok: false, message: `Adjustment is capped at ${CREDIBILITY_ADJUST_CAP} points.` }
  }
  return reasonRequired(reason, 'for a credibility adjustment')
}

export function checkAdminGrant(
  actor: User,
  target: User | undefined,
  grant: boolean,
  reason: string | undefined,
  allAdmins: User[]
): ActionResult | null {
  if (!target) return { ok: false, message: 'User not found.' }
  if (target.id === actor.id && !grant) {
    return { ok: false, message: 'You cannot remove your own admin rights.' }
  }
  if (grant && target.status !== 'active') {
    return { ok: false, message: 'Restore the account before granting admin rights.' }
  }
  if (!grant && allAdmins.filter((u) => u.id !== target.id).length === 0) {
    return { ok: false, message: 'There must be at least one admin.' }
  }
  return reasonRequired(reason, 'when changing admin rights')
}

/* Credibility movements for a moderation decision.
 *
 * Written as explicit transitions, and deliberately symmetric: undoing a
 * removal returns exactly the 25 points it took. The asymmetric version
 * (−25 to remove, +10 to restore) quietly fines people for a moderator's
 * mistake, which is precisely the unfairness this product exists to
 * complain about. Mirrors apply_review_status() in schema.sql. */
export function creditForTransition(
  from: ReviewStatus | null,
  to: ReviewStatus,
  isFirstOnVenue: boolean
): { credibility: number; verified: number } {
  const none = { credibility: 0, verified: 0 }
  if (from === to) return none

  if (to === 'live' && (from === null || from === 'held' || from === 'rejected')) {
    return { credibility: 10 + (isFirstOnVenue ? 5 : 0), verified: 1 }
  }
  if (from === 'live' && to === 'removed') return { credibility: -25, verified: -1 }
  if (from === 'removed' && to === 'live') return { credibility: 25, verified: 1 }
  if (from === 'live' && (to === 'held' || to === 'rejected')) return { credibility: -10, verified: -1 }
  return none
}

/** Human labels for the audit log, so the console does not show raw
 *  `review.removed` strings to somebody trying to read their own history. */
export function describeAction(action: string): string {
  const map: Record<string, string> = {
    'review.live': 'Published review',
    'review.held': 'Sent review back to the queue',
    'review.rejected': 'Rejected review',
    'review.removed': 'Removed review',
    'user.active': 'Restored account',
    'user.restricted': 'Restricted account',
    'user.suspended': 'Suspended account',
    'user.banned': 'Banned account',
    'user.credibility': 'Adjusted credibility',
    'user.admin_granted': 'Granted admin rights',
    'user.admin_revoked': 'Revoked admin rights',
    'admin.self_seeded': 'Became admin from the allowlist',
    'place.created': 'Added venue',
    'place.updated': 'Edited venue',
    'place.hidden': 'Hid venue',
    'place.restored': 'Restored venue',
    'place.merged': 'Merged venue',
  }
  return map[action] ?? action
}
