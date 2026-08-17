# Going live: database, accounts and email

The app runs today with no configuration at all — prototype mode keeps
everything in the browser, including a fake OTP whose code is printed on
screen. This document is the ~15 minutes that turns that into real
accounts, real moderation and real email.

Two accounts have to be created by you. I can't create accounts on your
behalf, and this sandbox can't reach either service, so this is the one
part that isn't automated.

---

## 1. Supabase — the database (5 min)

1. Create a project at [supabase.com](https://supabase.com). Free tier is
   fine: 500 MB, 50k monthly active users. Pick the Singapore region —
   it's the closest to KL and this is a latency-sensitive read path.
2. **SQL Editor → New query.** Paste the whole of
   [`supabase/schema.sql`](./supabase/schema.sql) and run it. It is safe
   to re-run later when the schema changes.
3. Make yourself an admin, in the same editor:

   ```sql
   insert into admin_allowlist (email, note)
   values ('billy@ark.tg', 'founder')
   on conflict (email) do nothing;
   ```

   Anyone signing in with an allowlisted address becomes an admin the
   moment their profile is created. This is also the way back in if you
   ever lose the admin flag — the list is checked at registration, so
   deleting your profile and signing up again restores it.

4. **Project Settings → API.** Copy the **Project URL** and the **anon
   public** key. You need both in step 4.

> The `service_role` key on that page is **not** used anywhere in this
> app, and should not be. It bypasses row-level security entirely; a key
> like that in browser-reachable code turns any bug into full compromise.
> Every privileged operation goes through a Postgres function that checks
> the caller's admin flag itself. Keep the service key for one-off scripts
> like `scripts/seed-osm.mjs` and nothing else.

---

## 2. Resend — the email (5 min)

Supabase's built-in mail sender is capped at a couple of messages an hour
and only delivers to your own team's addresses. That's enough to see the
flow work once and useless for testers, so a real sender is worth the
five minutes.

1. Sign up at [resend.com](https://resend.com). Free tier: 3,000 emails a
   month, 100 a day.
2. **Add a domain** and follow their DNS instructions — `ark.tg` if you
   want codes to come from `hello@ark.tg`.

   Without a verified domain, Resend only lets you send to the address
   that owns the Resend account. That's fine for testing it yourself and
   a hard stop the moment you invite anyone else, so do the domain now
   rather than discovering it on demo day.
3. **API Keys → Create.** Copy it once; it isn't shown again.
4. Back in Supabase: **Project Settings → Authentication → SMTP Settings**,
   enable custom SMTP:

   | Field | Value |
   | --- | --- |
   | Host | `smtp.resend.com` |
   | Port | `465` |
   | Username | `resend` |
   | Password | your Resend API key |
   | Sender email | `hello@ark.tg` (must be on the verified domain) |
   | Sender name | The Honest App |

---

## 3. Make it send a code, not a link

This is the step that is easy to miss. Out of the box Supabase emails a
magic **link**; the 6-digit code the app asks for only appears if the
template says so.

**Authentication → Email Templates**, and put `{{ .Token }}` in the body
of **both**:

- **Confirm signup** — the code new registrations get
- **Magic Link** — the code the "email me a one-time code instead" link
  on the sign-in tab sends

Same body works for both:

```html
<h2>Your Honest App code</h2>
<p>Enter this code to finish signing in:</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:700">{{ .Token }}</p>
<p>It expires in an hour. If you didn't ask for it, ignore this email.</p>
```

`signUp`, `signInWithOtp` and `verifyOtp({ type: 'email' })` — what
`lib/store.tsx` already calls — then work as a numeric code. Leave the
link in as well if you like; both work off the same token.

Verified against Supabase's own documentation on 2026-08-17.

---

## 4. Vercel — wire it up (2 min)

**Project → Settings → Environment Variables**, add to Production,
Preview and Development:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Redeploy. `CLOUD_ENABLED` flips on the presence of those two, so the app
switches from prototype mode to the database without a code change.

Both are meant to be public — the anon key is a claim about which
*project* you are talking to, not about who you are. What protects the
data is row-level security, which is why `scripts/test-rls.sh` exists.

---

## 5. Venues

The 24 seeded venues are hard-coded for the prototype. To load real ones:

```bash
node scripts/seed-osm.mjs           # dry run → seed-preview.json
node scripts/seed-osm.mjs --write   # upsert into Supabase
```

This one *does* need `SUPABASE_SERVICE_ROLE_KEY` in your shell — it writes
to a table the client role deliberately cannot write to. Never put that
key in Vercel.

---

## 5b. Your real admin account

The app ships with a built-in admin, **honestadmin / abc123**. That
credential is deliberately confined to prototype mode: it lives in
`lib/demo-data.ts`, guards a browser-local sandbox with no shared data,
and stops working the moment the two environment variables above are set.

It is also published in a public GitHub repository, so it is not a secret
and must not follow you into production.

Your real admin is made the ordinary way, once cloud mode is on:

1. Open `/auth` → **Create account**.
2. Register with the address you put on the allowlist in step 1, and a
   password you choose.
3. Verify the code, pick a username — `honestadmin` if you like the name.

You get the admin flag because the address is on `admin_allowlist`, not
because of anything you typed. If you ever need a second admin, promote
them from the console's Users tab; every grant is logged.

---

## 6. Check it worked

1. Open the site in a private window. The rail should no longer say
   "Prototype mode".
2. **/auth** → **Create account** → your allowlisted address and a
   password → a code should land in your inbox within a few seconds.
   Enter it, pick a username.
3. You should see an **ADMIN** badge, and Moderation should appear in the
   navigation. Open it: Overview, Queue, Reviews, Users, Venues, Audit log.
4. Sign out, then sign back in with the username and password. Both
   username and email should work in the identifier box.
5. Register a second account from a different address. It must **not**
   get the badge, and `/admin` must show the locked screen — but it must
   be able to vote and write, which a signed-out visitor cannot.
6. If you want to see the enforcement for yourself rather than take my
   word for it, run the security suite:

   ```bash
   ./scripts/test-rls.sh
   ```

   It loads this exact `schema.sql` into a throwaway Postgres and then
   attacks it as the same role a browser gets — 64 assertions, including
   that an ordinary account cannot set `is_admin` on itself, cannot award
   itself credibility, cannot ban anyone, cannot read the allowlist, and
   cannot edit the audit log. It needs a local Postgres 16
   (`apt install postgresql`); it never touches your real project.

---

## What is enforced where

| Rule | Where it lives |
| --- | --- |
| Only admins moderate | `require_admin()` inside each RPC, plus no update grant on the tables |
| Every admin action is logged | Same transaction as the action, in `admin_actions` |
| The log cannot be edited | No insert/update/delete grant to any client role |
| Nobody promotes themselves | Column grant limits profile updates to `username`, backed by a trigger |
| One review per person per venue | Unique constraint |
| Five reviews a day | Insert policy |
| Downvotes need 50 credibility | Insert policy on `votes` |
| No voting on your own review | Insert policy on `votes` |
| Emails are admin-only | They live in `auth.users`; `admin_list_users()` is the only door |
| Guests read but cannot write | Insert policies require `auth.uid()`; the sign-in panel is only the polite version |

One deliberate trade-off worth knowing about: `email_for_login()` lets the
sign-in box accept a username by mapping it to the email behind it. That
means anyone can turn a username they can see on the leaderboard into an
email address. It is a fair trade while the site is small, but before you
open the doors widely either `revoke execute on function
email_for_login(text) from anon, authenticated;` — sign-in by email only —
or put a rate limit in front of it.

The console in the browser enforces the same rules a second time so it can
refuse an invalid action without a round trip and so prototype mode
behaves the same. It is not what makes them true.

---

## Costs

| | Free tier | When it bites |
| --- | --- | --- |
| Supabase | 500 MB, 50k MAU | Projects pause after a week idle — hit it weekly during quiet spells |
| Resend | 3,000/month, 100/day | 100 signups in a day, which would be a good problem |
| Vercel | Hobby | Commercial use needs Pro; also no password protection on Hobby |
