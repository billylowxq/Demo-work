/* ===================================================================
   The audit gate.

   This is the only thing standing behind the word "honest", so it is
   written to be readable and tunable rather than clever. Every check
   returns a signal with a plain-English explanation, because a user
   who gets held deserves to know exactly why — an opaque rejection is
   how a review community earns a reputation for being arbitrary.

   Design stance: the gate is tuned to be GENEROUS on borderline cases
   and harsh only on the unambiguous ones (spam, promo, generated
   boilerplate). A false reject costs a real reviewer we may never get
   back. A false accept costs one mediocre review that voting can bury.
=================================================================== */

export type Severity = 'ok' | 'info' | 'warn' | 'fail'
export type Verdict = 'pass' | 'hold' | 'reject'

export interface Signal {
  id: string
  label: string
  severity: Severity
  detail: string
  penalty: number
}

export interface AuditResult {
  score: number
  verdict: Verdict
  signals: Signal[]
  specificity: { hits: string[]; count: number }
  wordCount: number
  headline: string
}

export const PASS_AT = 70
export const HOLD_AT = 45

/* --- lexicons ---------------------------------------------------- */

// KL-weighted dish vocabulary. Naming an actual dish is the single
// strongest cheap signal that someone really ate somewhere.
const DISHES = [
  'nasi lemak','char kuey teow','char koay teow','roti canai','roti telur','laksa','asam laksa',
  'curry laksa','satay','rendang','teh tarik','kopi','kopi o','bak kut teh','dim sum','cendol',
  'mee goreng','mee rebus','hokkien mee','wantan mee','wanton mee','pan mee','chee cheong fun',
  'nasi kandar','nasi campur','banana leaf','murtabak','apam balik','ais kacang','abc','rojak',
  'popiah','yong tau foo','claypot','claypot chicken rice','chicken rice','duck rice','char siew',
  'siew yuk','dry pork noodle','curry mee','prawn mee','fish head curry','sambal','belacan',
  'kaya toast','soft boiled egg','half boiled egg','nasi briyani','briyani','tandoori','naan',
  'thosai','dosai','idli','vadai','putu mayam','bubur','congee','porridge','lor bak','otak otak',
  'ikan bakar','ayam goreng','ayam penyet','sup tulang','maggi goreng','roti tissue','cheese naan',
  'croissant','flat white','latte','cappuccino','espresso','cold brew','matcha','affogato',
  'sourdough','pasta','carbonara','ramen','sushi','sashimi','katsu','udon','pho','banh mi',
  'burger','fries','steak','pizza','tacos','pancake','waffle','cake','tiramisu','gelato',
]

const AI_PHRASES = [
  'nestled in the heart','a testament to','hidden gem','culinary journey','tantalizing',
  'burst of flavor','burst of flavour','leaves you wanting more','a must-visit','for those seeking',
  'elevates the','symphony of flavors','symphony of flavours','delightful blend','perfectly balanced',
  'cozy ambiance','cozy ambience','warm and inviting atmosphere','whether you are','whether you’re',
  'look no further','a feast for the senses','truly exceptional','second to none','stood the test of time',
  'in conclusion','overall, i would','without a doubt','the perfect blend','a delightful experience',
  'catering to every palate','tickle your taste buds','food lovers rejoice','worth every penny',
  'transports you to','impeccable service','meticulously crafted','a true gem','plays a vital role',
]

const SUPERLATIVES = [
  'amazing','incredible','perfect','exceptional','outstanding','phenomenal','sublime','divine',
  'flawless','unforgettable','breathtaking','stunning','magnificent','spectacular','superb',
]

const PROMO = [
  'whatsapp','wasap','dm me','promo code','discount code','click here','visit our','follow us',
  'subscribe','http://','https://','www.','.com','telegram','wechat','free delivery code',
  'use code','referral','sign up now','limited time offer',
]

const FIRST_PERSON = /\b(i|i'?m|i'?ve|my|we|we'?re|our|us|me)\b/i

/* --- helpers ----------------------------------------------------- */

const words = (t: string) => t.trim().split(/\s+/).filter(Boolean)

const sentences = (t: string) =>
  t.split(/[.!?\n]+/).map((s) => s.trim()).filter((s) => s.length > 0)

function stdev(xs: number[]) {
  if (xs.length < 2) return 0
  const m = xs.reduce((a, b) => a + b, 0) / xs.length
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length)
}

/** Character trigram cosine similarity — cheap near-duplicate detection
 *  that survives light paraphrasing. */
export function similarity(a: string, b: string) {
  const grams = (s: string) => {
    const t = s.toLowerCase().replace(/\s+/g, ' ')
    const set = new Map<string, number>()
    for (let i = 0; i < t.length - 2; i++) {
      const g = t.slice(i, i + 3)
      set.set(g, (set.get(g) ?? 0) + 1)
    }
    return set
  }
  const A = grams(a)
  const B = grams(b)
  if (!A.size || !B.size) return 0
  let dot = 0
  for (const [g, v] of A) dot += v * (B.get(g) ?? 0)
  const magA = Math.sqrt([...A.values()].reduce((s, v) => s + v * v, 0))
  const magB = Math.sqrt([...B.values()].reduce((s, v) => s + v * v, 0))
  return dot / (magA * magB)
}

/* --- specificity ------------------------------------------------- */
/* A real review contains concrete detail: a dish, a price, a wait time,
   a day, a staff interaction. Generated text is fluent but generic.  */

export function findSpecifics(text: string) {
  const t = text.toLowerCase()
  const hits: string[] = []

  const price = t.match(/\brm\s?\d+(\.\d{1,2})?/gi)
  if (price) hits.push(`price (${price[0].trim()})`)

  const clock = t.match(/\b\d{1,2}([:.]\d{2})?\s?(am|pm)\b/gi)
  if (clock) hits.push(`time (${clock[0].trim()})`)

  const waited = t.match(/\b\d+\s?(min|mins|minute|minutes|hour|hours|hr|hrs)\b/gi)
  if (waited) hits.push(`duration (${waited[0].trim()})`)

  const day = t.match(
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekday|weekend|lunch|dinner|breakfast|brunch|supper)\b/gi
  )
  if (day) hits.push(`occasion (${day[0].trim()})`)

  // Word-boundary match, not substring: plain `includes` matches "pho"
  // inside "symphony", which handed generated text a free specificity hit.
  const dish = DISHES.filter((d) =>
    new RegExp(`(^|[^a-z])${d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i').test(t)
  )
  for (const d of dish.slice(0, 3)) hits.push(`dish (${d})`)

  const qty = t.match(/\b(\d+)\s?(pax|people|persons|plates?|bowls?|cups?|pieces?|servings?)\b/gi)
  if (qty) hits.push(`quantity (${qty[0].trim()})`)

  const staff = /\b(waiter|waitress|staff|auntie|uncle|cashier|barista|owner|manager|boss)\b/i.test(t)
  if (staff) hits.push('staff interaction')

  const parking = /\b(parking|valet|grab|lrt|mrt|monorail|queue|line|reservation|booking)\b/i.test(t)
  if (parking) hits.push('logistics detail')

  return hits
}

/* --- the gate ---------------------------------------------------- */

export interface AuditContext {
  /** Bodies of the author's own recent reviews — catches copy-paste. */
  authorHistory?: string[]
  /** Bodies of existing reviews on this venue — catches lifted text. */
  venueReviews?: string[]
  /** Reviews this author already submitted today. */
  reviewsToday?: number
}

export function auditReview(raw: string, ctx: AuditContext = {}): AuditResult {
  const text = raw.trim()
  const w = words(text)
  const wordCount = w.length
  const lower = text.toLowerCase()
  const signals: Signal[] = []
  let score = 100

  const add = (s: Omit<Signal, 'penalty'> & { penalty?: number }) => {
    const sig: Signal = { penalty: 0, ...s }
    signals.push(sig)
    score -= sig.penalty
  }

  /* Layer 1 — structural ----------------------------------------- */

  if (wordCount < 15) {
    add({
      id: 'too-short',
      label: 'Too short',
      severity: 'fail',
      detail: `${wordCount} words. We need at least 15 for a review to be useful to anyone.`,
      penalty: 60,
    })
  } else if (wordCount < 35) {
    add({
      id: 'brief',
      label: 'On the brief side',
      severity: 'warn',
      detail: `${wordCount} words. Not disqualifying, but short reviews rarely earn upvotes.`,
      penalty: 10,
    })
  }

  if ((ctx.reviewsToday ?? 0) >= 8) {
    add({
      id: 'rate-limit',
      label: 'Daily limit reached',
      severity: 'fail',
      detail: 'You have submitted 8 reviews today. The cap exists to stop bulk posting.',
      penalty: 70,
    })
  }

  const promoHit = PROMO.filter((p) => lower.includes(p))
  if (promoHit.length) {
    add({
      id: 'promo',
      label: 'Promotional content',
      severity: 'fail',
      detail: `Contains "${promoHit[0]}". Links, contact details and promo codes are not reviews.`,
      penalty: 80,
    })
  }

  const caps = text.replace(/[^A-Za-z]/g, '')
  const capsRatio = caps ? (text.match(/[A-Z]/g)?.length ?? 0) / caps.length : 0
  if (capsRatio > 0.5 && wordCount > 8) {
    add({
      id: 'shouting',
      label: 'Mostly capitals',
      severity: 'warn',
      detail: 'Heavy caps usually signals venting rather than reviewing.',
      penalty: 15,
    })
  }

  const bangs = (text.match(/!/g) ?? []).length
  if (bangs >= 5) {
    add({
      id: 'exclaim',
      label: 'Exclamation-heavy',
      severity: 'warn',
      detail: `${bangs} exclamation marks.`,
      penalty: 8,
    })
  }

  /* Duplicate detection ------------------------------------------ */

  const dupSelf = (ctx.authorHistory ?? []).map((h) => similarity(text, h))
  const maxSelf = dupSelf.length ? Math.max(...dupSelf) : 0
  if (maxSelf > 0.65) {
    add({
      id: 'self-dupe',
      label: 'Near-duplicate of your own review',
      severity: 'fail',
      detail: `${Math.round(maxSelf * 100)}% similar to something you already posted.`,
      penalty: 70,
    })
  }

  const dupVenue = (ctx.venueReviews ?? []).map((h) => similarity(text, h))
  const maxVenue = dupVenue.length ? Math.max(...dupVenue) : 0
  if (maxVenue > 0.7) {
    add({
      id: 'venue-dupe',
      label: 'Near-duplicate of an existing review',
      severity: 'fail',
      detail: `${Math.round(maxVenue * 100)}% similar to a review already on this venue.`,
      penalty: 70,
    })
  }

  /* Layer 2 — specificity ---------------------------------------- */

  const specifics = findSpecifics(text)
  if (specifics.length === 0) {
    add({
      id: 'no-specifics',
      label: 'Nothing specific',
      severity: 'fail',
      detail:
        'No dish, price, wait time, or detail that shows you were actually there. This is the check most generated text fails.',
      penalty: 40,
    })
  } else if (specifics.length === 1) {
    add({
      id: 'thin-specifics',
      label: 'Only one concrete detail',
      severity: 'warn',
      detail: `Found: ${specifics[0]}. One more would strengthen it.`,
      penalty: 8,
    })
  } else {
    add({
      id: 'specifics',
      label: `${specifics.length} concrete details`,
      severity: 'ok',
      detail: specifics.slice(0, 4).join(', '),
      penalty: 0,
    })
  }

  /* Layer 3 — generated-text heuristics -------------------------- */

  const aiHits = AI_PHRASES.filter((p) => lower.includes(p))
  if (aiHits.length >= 2) {
    add({
      id: 'ai-phrases',
      label: 'Reads as generated',
      severity: 'fail',
      detail: `Stock phrasing: "${aiHits.slice(0, 3).join('", "')}".`,
      penalty: 45,
    })
  } else if (aiHits.length === 1) {
    add({
      id: 'ai-phrase',
      label: 'Stock phrasing',
      severity: 'warn',
      detail: `"${aiHits[0]}" is a phrase that shows up constantly in generated reviews.`,
      penalty: 15,
    })
  }

  const sents = sentences(text)
  if (sents.length >= 4) {
    const lens = sents.map((s) => words(s).length)
    const sd = stdev(lens)
    const mean = lens.reduce((a, b) => a + b, 0) / lens.length
    if (sd < 2.2 && mean > 8) {
      add({
        id: 'uniform',
        label: 'Unnaturally even sentences',
        severity: 'warn',
        detail: `Every sentence is about ${Math.round(mean)} words. People do not write that evenly.`,
        penalty: 18,
      })
    }
  }

  if (!FIRST_PERSON.test(text) && wordCount > 25) {
    add({
      id: 'no-first-person',
      label: 'No first-person voice',
      severity: 'warn',
      detail: 'Never says I or we. Real accounts of a meal almost always do.',
      penalty: 18,
    })
  }

  const supHits = SUPERLATIVES.filter((s) => lower.includes(s))
  const supDensity = wordCount ? (supHits.length / wordCount) * 100 : 0
  if (supHits.length >= 3 && supDensity > 2) {
    add({
      id: 'superlatives',
      label: 'Superlative stacking',
      severity: 'warn',
      detail: `${supHits.length} superlatives (${supHits.slice(0, 3).join(', ')}) with little concrete detail behind them.`,
      penalty: 15,
    })
  }

  const emDash = (text.match(/—/g) ?? []).length
  if (emDash >= 3) {
    add({
      id: 'em-dash',
      label: 'Heavy em-dash use',
      severity: 'info',
      detail: `${emDash} em-dashes. Weak signal on its own, counted lightly.`,
      penalty: 5,
    })
  }

  /* Verdict ------------------------------------------------------- */

  score = Math.max(0, Math.min(100, Math.round(score)))

  const hardFail = signals.some(
    (s) => s.severity === 'fail' && ['promo', 'too-short', 'rate-limit', 'self-dupe', 'venue-dupe'].includes(s.id)
  )

  let verdict: Verdict
  if (hardFail) verdict = 'reject'
  else if (score >= PASS_AT) verdict = 'pass'
  else if (score >= HOLD_AT) verdict = 'hold'
  else verdict = 'reject'

  // A review with fewer than two concrete details can never auto-publish,
  // however polished it reads. This is the load-bearing rule: fluency is
  // cheap and generated text is fluent, but specifics are only free to
  // someone who actually turned up. Held, not rejected — a thin review
  // from a real person is a nudge case, not an offence.
  if (verdict === 'pass' && specifics.length < 2) verdict = 'hold'

  const headline =
    verdict === 'pass'
      ? 'Looks like a real review. This will publish immediately.'
      : verdict === 'hold'
        ? 'This needs a human look before it goes live.'
        : 'This will not publish as written.'

  return {
    score,
    verdict,
    signals,
    specificity: { hits: specifics, count: specifics.length },
    wordCount,
    headline,
  }
}
