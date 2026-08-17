# The Honest App

Credibility-weighted food reviews for Kuala Lumpur. Mobile-web first, with a
real desktop layout above 1024px.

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

## Accounts, moderation and email

Three levels of access:

| | Can | Cannot |
| --- | --- | --- |
| **Guest** | Read every venue, review, score and the leaderboard | Write, vote |
| **Member** | Everything a guest can, plus writing and voting | Reach `/admin` |
| **Admin** | Everything, plus the console | — |

Guests are not shown disabled buttons. The controls stay live, and using
one raises a sign-in panel that says what an account is for and returns
you to where you were. A greyed-out control explains nothing.

Sign in takes a username or email plus a password. Registering takes an
email and a password, verifies the address with a 6-digit code, then
claims a username — issued and checked by Supabase Auth. Moderation lives
at `/admin` and is admin-only.

**Prototype mode ships a built-in admin: `honestadmin` / `abc123`.** It
exists only when no database is configured — it guards a browser-local
sandbox rather than an account, and stops working the moment the Supabase
variables are set. It is in a public repository, so it is not a secret;
see [`SETUP.md`](./SETUP.md) for making a real one.

Both need a database. With none configured the app stays in prototype
mode and both still work — the OTP code is printed on screen instead of
emailed, and the console runs against local state — so the whole thing is
walkable before any of it is wired up. **[`SETUP.md`](./SETUP.md)** is the
~15 minutes that makes it real.

The rules that matter are enforced in Postgres, not in React:

```bash
./scripts/test-rls.sh    # 64 assertions against a throwaway Postgres
```

That script loads `supabase/schema.sql` into a real database and then
attacks it as the role a browser gets: an ordinary account cannot set
`is_admin`, award itself credibility, ban anyone, read the admin
allowlist, or edit the audit log. There is no `service_role` key anywhere
in the app — every privileged operation is a `security definer` function
that checks the caller's admin flag itself and writes an audit row in the
same transaction.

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

## Layout and breakpoints

One codebase, three compositions. Which one you get is decided entirely by CSS
media queries — nothing measures the window in JavaScript, because that means
the server renders one layout and the client corrects it a frame later, which
is a visible flash and a hydration mismatch.

| Width | Navigation | Composition |
| --- | --- | --- |
| `< 1024px` | Bottom tab bar | 480px phone column, centred |
| `1024–1279px` | Left rail (`components/SideNav.tsx`) | One wide column |
| `≥ 1280px` | Left rail | Two-pane: list + sticky map, venue rail, side-by-side composer |

`components/AppFrame.tsx` holds both navigation models; `.app-frame`, `.shell`,
`.rail` and `.wrap` in `app/globals.css` do the rest. The phone layout is the
default and every desktop rule is additive, so a change at `lg:`/`xl:` cannot
reach it.

Why the two desktop steps: at 1024px the rail already costs 268px, so a
second column would leave roughly 300px for content. Splitting into panes only
from 1280px keeps every column readable instead of technically two columns.

Checks:

```bash
node scripts/e2e-desktop.mjs        # rail, two-pane discover, phone unchanged
node scripts/e2e-admin.mjs         # console, moderation, registration flow
node scripts/shots-responsive.mjs   # every screen at 1440/1280/1024/820/390 → /tmp/shots
```

Both expect `npx next start -p 3100` to be running.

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
app/
  admin/page.tsx           The console: queue, reviews, users, venues, log
  auth/page.tsx            Register: email -> 6-digit code -> username
components/
  AppFrame.tsx             Side rail + phone tab bar, chosen by media query
  SideNav.tsx              Desktop rail: navigation and standing
lib/
  admin-rules.ts           Admin rules, mirrored from schema.sql
  audit.ts                 The audit gate (pure, testable)
  scoring.ts               Tiers, weights, Bayesian venue scoring
  store.tsx                Client state + actions
  demo-data.ts             Seed venues, users, reviews
supabase/schema.sql        Tables, triggers, admin RPCs, RLS, grants
scripts/test-rls.sh        Loads the schema into Postgres and attacks it
scripts/seed-osm.mjs       OpenStreetMap → Supabase venue seeder
```

## Before public launch

- [ ] Remove the account switcher and reset button in `app/profile/page.tsx`
- [ ] Work through [`SETUP.md`](./SETUP.md) — credibility gates mean nothing
      without real accounts
- [ ] Terms of service and a working takedown route (defamation exposure is
      real in Malaysia)
- [ ] Rate limiting at the edge, not just in the audit function
