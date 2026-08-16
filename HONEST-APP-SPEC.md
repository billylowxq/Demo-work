# The Honest App — Product Spec v1

**Owner:** Billy Low
**Date:** 16 August 2026
**Scope of v1:** Food & beverage, Kuala Lumpur only. Mobile browser first.

---

## 1. The problem

Restaurant reviews in Malaysia are close to worthless as a decision tool.

- **Everything is 4.3.** Google Maps ratings compress into a narrow band where a great place and a mediocre one are separated by 0.2 stars. The signal is gone.
- **Reviews are bought.** Paid review farms, "leave us 5 stars for a free drink," and influencer barter deals are standard practice, not fringe abuse.
- **Review-bombing is unpunished.** A competitor or a single angry customer with five accounts can knock a place down, and nothing in the system pushes back.
- **The reviewer is anonymous and consequence-free.** You have no idea whether the person who wrote it eats out four times a week or has never reviewed anything before. Both count exactly the same.

Tabelog works in Japan because it fixes the last point. Reviewers have persistent, visible reputations, and the score is weighted by who is talking — not just how many. Nobody has built that for Kuala Lumpur.

## 2. The product

A public review platform where **the reviewer's credibility is part of the score.**

Anyone can read. Anyone registered can write. But a review from someone with 200 verified reviews and a strong upvote record moves a venue's score considerably more than a review from an account created this morning. Credibility is earned, visible, gamified as a leaderboard — and losable.

**The one-line pitch:** Tabelog's trust model, built for KL, starting with food.

**Why this wins where a plain review app doesn't:** "Anyone can review and vote" alone reproduces Google Maps. The defensible mechanic is the credibility-weighted score plus the audit gate. That combination is the product; everything else is packaging.

## 3. Audience

**Primary (v1 testers):** KL food-obsessed 22–40. The people already in Facebook food groups and following KL food accounts, who post their own finds and are frustrated that their opinion carries the same weight as a bot's.

**Secondary (the volume):** Anyone in KL deciding where to eat in the next 30 minutes. They never write a review. They just need a score they can trust. The primary group's labour serves this group — that's the flywheel.

**Deliberately not v1:** Tourists (need multi-language, different discovery patterns), venue owners (a business dashboard is a v2+ product with a different sales motion).

## 4. Core loop

```
Discover a place  →  Eat  →  Write a review  →  Audit gate  →  Live
                                                     ↓
                                              Earn points
                                                     ↓
                                        Community upvotes/downvotes
                                                     ↓
                                     Credibility rises or falls
                                                     ↓
                        Your future reviews carry more (or less) weight
                                                     ↓
                                          Leaderboard position
```

The loop closes because credibility is *spent* implicitly: it determines how much your opinion moves the number. That's the reward. The leaderboard makes it visible and competitive.

## 5. The credibility system

### Points

| Event | Points |
|---|---|
| Review passes audit and goes live | **+10** |
| Upvote received on your review | **+2** |
| Downvote received on your review | **−3** |
| Review removed by admin | **−25** |
| First review on a venue nobody has covered | **+5 bonus** |

The "first review" bonus exists to push coverage outward. Without it everyone reviews the same twenty famous places and the long tail stays empty — which is exactly where a KL food app earns its reputation.

### Tiers and score weight

A user's credibility tier sets the weight their reviews carry in a venue's score.

| Tier | Points | Review weight |
|---|---|---|
| Newcomer | 0–49 | 0.5× |
| Regular | 50–199 | 1.0× |
| Trusted | 200–599 | 1.75× |
| Connoisseur | 600–1,499 | 2.5× |
| Honest Elite | 1,500+ | 3.0× |

A Newcomer is deliberately worth *less* than a full vote. New accounts are where abuse lives, and this makes a farm of fresh accounts expensive rather than free.

### Restriction and banning

| Trigger | Consequence |
|---|---|
| Credibility below −20 | Cannot post new reviews. Removed from leaderboard. Existing reviews stay but drop to 0.25× weight. |
| Credibility below −50 | Account suspended pending appeal. |
| Admin ban | All access revoked; reviews hidden, not deleted (kept for audit trail). |

**Restriction is recoverable.** A restricted user can appeal, and admins can restore. A permanent, silent, unappealable ban is how a review community earns a reputation for being unfair — which is a strange thing for an app called The Honest App to be accused of.

### Anti-brigading guards

The downvote is the most abusable control in the system. Three guards:

1. **Only users at Regular tier or above can downvote.** Newcomers can upvote but not downvote. A fresh account army cannot bury anyone.
2. **Vote velocity detection.** N downvotes on one author's reviews from a cluster of accounts inside a short window flags the *voters*, not the author.
3. **You cannot vote on reviews for a venue you have reviewed.** Removes the direct incentive to bury a competing opinion.

## 6. The audit gate

This is what the word "honest" is actually staking a claim on. A review must pass before it goes live.

**Layer 1 — Structural (instant reject)**
- One review per user per venue
- Minimum length; maximum reviews per user per day
- Cooldown between submissions
- Near-duplicate detection against the user's own history and the venue's existing reviews

**Layer 2 — Specificity requirement**
The single cheapest and strongest anti-AI signal. A real review contains concrete detail: a dish name, a price, a wait time, a day of the week, a staff interaction. Generated text is fluent but generic. A review that names nothing specific gets held.

**Layer 3 — AI-text heuristics**
Scored, not binary: uniform sentence length, superlative stacking, absence of first-person specifics, telltale generated phrasing ("nestled in the heart of," "a testament to," "hidden gem that truly"), unnatural punctuation density.

**Layer 4 — Verdict**

| Audit score | Outcome |
|---|---|
| Pass | Auto-publishes. User earns points immediately. |
| Borderline | Held for admin review. User sees "under review," not a rejection. |
| Fail | Rejected with a specific reason and a chance to rewrite. No point penalty on a first offence. |

Admins retain delete/remove on anything already live.

**On the word "verified":** for v1 it means *passed the audit and written by an email-verified account.* It does not mean we confirmed the person ate there. Say this plainly in the UI. Overclaiming verification is the fastest way to lose the trust the whole product is built on. GPS check-in proximity and receipt upload are the v2 path to a stronger claim.

## 7. Venue scoring

Not a flat average. Two corrections:

**Credibility weighting** — each review counts according to its author's tier weight.

**Bayesian prior** — a venue with two glowing reviews should not outrank one with two hundred good ones. Scores pull toward the global mean until enough weighted evidence accumulates.

```
score = (C × m + Σ(wᵢ × rᵢ)) / (C + Σwᵢ)

where  m = global mean rating across all venues
       C = prior strength (start at 8)
       wᵢ = author credibility weight
       rᵢ = review rating
```

Display raw average and review count alongside the Honest Score. Hiding the inputs invites accusations of manipulation.

## 8. v1 feature cut

**In**

- Browse/search KL F&B venues (map + list)
- Venue detail: Honest Score, reviews sorted by helpfulness
- Write a review with live audit feedback before submit
- Upvote/downvote with tier gating
- Credibility profile: points, tier, history
- Leaderboard
- Email auth
- Admin panel: review queue, remove, ban

**Out (and why)**

| Cut | Reason |
|---|---|
| Photo upload | Storage, moderation burden, EXIF handling. Big surface for a test. v1.1. |
| Comments/replies | A second moderation problem before the first one is solved. |
| Non-food genres | The whole point of starting narrow. Ship food, prove the model. |
| Native iOS/Android | Mobile web first, as agreed. Wrap later. |
| Venue owner accounts | Different product, different motion. |
| Multi-language | Adds translation QA to every moderation decision. |

## 9. Technical decisions

| Area | Choice | Why |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | Vercel-native, one deploy target |
| Styling | Tailwind | Fast iteration, mobile-first by default |
| Database + auth | Supabase (Postgres, RLS) | Free tier covers testing; SQL not a proprietary layer |
| Venue data | OpenStreetMap via Overpass API, seeded into own DB | Free, no billing account, no per-request meter, data is yours |
| Map | MapLibre GL + OSM tiles | Open, no key |
| Hosting | Vercel | Already your choice |

**The Google Places decision.** Google's $200/month free credit ended in February 2025. Places now requires an active billing account and charges from the first request — a public test with unpredictable traffic is an uncapped meter pointed at your card. OSM's KL F&B coverage is strong. Seeding into your own database also means venue lookups cost nothing at runtime and you are not renting your core dataset. If OSM coverage gaps appear in specific neighbourhoods, a Google adapter can fill them selectively.

**Watch item:** Supabase free-tier projects pause after one week of inactivity. Fine during active testing; set a keep-alive ping if the project goes quiet.

## 10. Risks

| Risk | Severity | Mitigation |
|---|---|---|
| **Cold start** — a review app with no reviews is useless | **Highest** | Seed KL venues so the map is full from day one. Recruit 20–30 real reviewers before public launch. The first-review bonus pushes coverage. |
| Defamation exposure (Malaysia) | High | Clear terms, working takedown flow, named-staff-conduct claims routed to admin queue, keep removed content for audit |
| Audit false positives frustrate genuine users | Medium | Never hard-reject on a first offence; always give a specific reason and a rewrite path |
| Sybil attack — farm accounts | Medium | Newcomer 0.5× weight, downvote tier gate, email verification, velocity detection |
| Leaderboard drives quantity over quality | Medium | Upvote points exceed volume points over time; consider decay so dormant accounts drift down |

## 11. What "done" means for the test

The public test is answering one question: **do people write real reviews, and does the audit gate hold?**

Success signals:
- Reviews submitted per active tester
- Audit pass rate (a healthy band is roughly 70–85%; far above means the gate is too loose, far below means it is punishing real users)
- Whether anyone attempts to game the leaderboard — a good problem, and the earlier it surfaces the better
- Do read-only users return without ever writing anything

Not measuring yet: retention curves, revenue, growth. Too early to be meaningful.
