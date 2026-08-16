# The Honest App

Credibility-weighted food reviews for Kuala Lumpur. Mobile-web first.

A review's influence depends on who wrote it. Every submission passes an audit
gate before publishing, and reviewer credibility is earned, visible, and losable.

See [`HONEST-APP-SPEC.md`](./HONEST-APP-SPEC.md) for the product reasoning.

---

## Run it locally

```bash
npm install
npm run dev
# http://localhost:3000
```

It runs with **no configuration**. The prototype ships with 24 real KL venues and
34 seeded reviews, and persists your activity to `localStorage`.

> **Prototype mode caveat:** state is per-browser. Two testers will not see each
> other's reviews until Supabase is connected (below). This is fine for testing
> the *flow* — the audit gate, the scoring, the leaderboard — but it does not
> test community dynamics. Wire Supabase before recruiting more than a handful
> of people.

## Deploy to Vercel

```bash
npm i -g vercel
vercel            # preview URL
vercel --prod     # production URL
```

Or push to GitHub and import the repo at [vercel.com/new](https://vercel.com/new).
No environment variables are needed for prototype mode.

## Going multi-user (Supabase)

1. Create a project at [supabase.com](https://supabase.com) — the free tier
   covers testing (500 MB database, 50k monthly active users).
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in **SQL Editor**. It
   creates the tables, the credibility triggers, and the row-level security
   policies.
3. Add environment variables in Vercel:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ…
   SUPABASE_SERVICE_ROLE_KEY=eyJ…     # server-side only, never expose
   ```

4. Seed real venue data from OpenStreetMap:

   ```bash
   node scripts/seed-osm.mjs           # dry run → seed-preview.json
   node scripts/seed-osm.mjs --write   # upsert into Supabase
   ```

> Free Supabase projects **pause after one week of inactivity**. During an
> active test that never triggers; if the project goes quiet, hit it once a
> week or upgrade.

### Security note

The rules that matter are enforced in Postgres, not in React:

- one review per person per venue → `unique (place_id, author_id)`
- downvoting requires 50+ credibility → RLS policy on `votes`
- you cannot vote on your own review → RLS policy on `votes`
- credibility only moves via `security definer` triggers

A disabled button is a hint. The database constraint is the actual rule.

## The audit gate

`lib/audit.ts` is standalone and dependency-free. Test it directly:

```bash
npx tsx scripts/test-audit.ts
```

Four layers: structural limits → **specificity requirement** → generated-text
heuristics → verdict. The specificity check is the load-bearing one: a review
that names no dish, price, wait time or concrete detail cannot auto-publish,
however fluent it reads. Fluency is cheap; specifics are only free to someone
who actually turned up.

Tuning knobs live at the top of the file (`PASS_AT`, `HOLD_AT`) and in the
lexicons. Expect to tune these against real submissions — target a **70–85%**
auto-pass rate. Far above and the gate is decorative; far below and it is
punishing real people.

## Project layout

```
app/
  page.tsx                 Discover — search, filter, list/map
  place/[id]/page.tsx      Venue detail, score breakdown, ranked reviews
  write/[placeId]/page.tsx Review composer with the live audit gate
  leaderboard/page.tsx     Credibility rankings
  profile/page.tsx         Your tier, points, review history
  admin/page.tsx           Moderation queue, remove, ban
lib/
  audit.ts                 The audit gate (pure, testable)
  scoring.ts               Tiers, weights, Bayesian venue scoring
  store.tsx                Client state + actions
  demo-data.ts             Seed venues, users, reviews
supabase/schema.sql        Tables, triggers, RLS
scripts/seed-osm.mjs       OpenStreetMap → Supabase venue seeder
```

## Before public launch

- [ ] Remove the account switcher and reset button in `app/profile/page.tsx`
- [ ] Wire Supabase auth (email magic link) — credibility gates mean nothing
      without real accounts
- [ ] Terms of service and a working takedown route (defamation exposure is
      real in Malaysia)
- [ ] Rate limiting at the edge, not just in the audit function
