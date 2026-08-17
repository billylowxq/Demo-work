-- The Honest App — Postgres schema for Supabase
-- Run in Supabase Studio → SQL Editor. Safe to re-run.
--
-- The governing idea: every rule that matters is enforced here, not in
-- React. A disabled button is a hint. A policy is the rule. Admin powers
-- in particular are exercised through security-definer functions that
-- check the caller's admin flag themselves and write an audit row — so
-- there is no code path that moderates without leaving a trace, and no
-- client-side mistake that can hand someone else's account away.

-- ============================================================
-- Types
-- ============================================================
do $$ begin
  create type user_status as enum ('active', 'restricted', 'suspended', 'banned');
exception when duplicate_object then null; end $$;

do $$ begin
  create type review_status as enum ('live', 'held', 'rejected', 'removed');
exception when duplicate_object then null; end $$;

-- ============================================================
-- Admin allowlist
--
-- Seeded by you before first sign-in. Whoever signs in with one of these
-- addresses becomes an admin at the moment their profile is created.
-- This exists so there is always a way back in: if the last admin row is
-- deleted, signing in again with an allowlisted address restores it.
-- ============================================================
create table if not exists admin_allowlist (
  email      text primary key,
  note       text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Profiles  (1:1 with auth.users)
--
-- No email column on purpose. Emails live in auth.users, which the
-- client role cannot read; the console reaches them through
-- admin_list_users() instead. One copy of the PII, one place to protect.
-- ============================================================
create table if not exists profiles (
  id                  uuid primary key references auth.users on delete cascade,
  username            text unique not null check (char_length(username) between 3 and 24),
  credibility         integer not null default 0,
  verified_reviews    integer not null default 0,
  upvotes_received    integer not null default 0,
  downvotes_received  integer not null default 0,
  status              user_status not null default 'active',
  status_reason       text,
  status_changed_at   timestamptz,
  status_changed_by   uuid references profiles (id),
  is_admin            boolean not null default false,
  created_at          timestamptz not null default now()
);

create index if not exists profiles_credibility_idx on profiles (credibility desc);
create index if not exists profiles_status_idx on profiles (status) where status <> 'active';

-- ============================================================
-- Places
-- ============================================================
create table if not exists places (
  id          uuid primary key default gen_random_uuid(),
  osm_id      bigint unique,
  name        text not null check (char_length(name) between 1 and 160),
  cuisine     text,
  area        text,
  address     text,
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  price_band  smallint default 2 check (price_band between 1 and 4),
  hidden      boolean not null default false,
  merged_into uuid references places (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists places_area_idx on places (area);
create index if not exists places_geo_idx  on places (lat, lng);
create index if not exists places_live_idx on places (name) where hidden = false;

-- ============================================================
-- Reviews
-- ============================================================
create table if not exists reviews (
  id                uuid primary key default gen_random_uuid(),
  place_id          uuid not null references places on delete cascade,
  author_id         uuid not null references profiles on delete cascade,
  rating            numeric(2,1) not null check (rating between 1 and 5),
  body              text not null check (char_length(body) between 40 and 4000),
  status            review_status not null default 'held',
  audit_score       smallint not null default 0,
  held_reason       text,
  moderation_reason text,
  moderated_by      uuid references profiles (id),
  moderated_at      timestamptz,
  upvotes           integer not null default 0,
  downvotes         integer not null default 0,
  created_at        timestamptz not null default now(),
  -- One review per person per venue. Enforced by the database, not by
  -- the client, because the client is the part an attacker controls.
  unique (place_id, author_id)
);

create index if not exists reviews_place_idx  on reviews (place_id, status);
create index if not exists reviews_author_idx on reviews (author_id);
create index if not exists reviews_status_idx on reviews (status) where status = 'held';

-- ============================================================
-- Votes
-- ============================================================
create table if not exists votes (
  review_id  uuid not null references reviews on delete cascade,
  voter_id   uuid not null references profiles on delete cascade,
  value      smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (review_id, voter_id)
);

-- ============================================================
-- Audit log
--
-- Append-only. No role is granted insert, update or delete — the only
-- writer is log_admin_action() below, which runs as definer. An admin
-- cannot quietly edit their own history, which is the entire point of
-- keeping one.
-- ============================================================
create table if not exists admin_actions (
  id           bigint generated always as identity primary key,
  actor_id     uuid references profiles (id),
  actor_name   text not null,
  action       text not null,
  target_type  text not null check (target_type in ('review', 'user', 'place', 'system')),
  target_id    uuid,
  target_label text,
  reason       text,
  meta         jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create index if not exists admin_actions_recent_idx on admin_actions (created_at desc);
create index if not exists admin_actions_target_idx on admin_actions (target_type, target_id);

-- ============================================================
-- Helpers
--
-- Every definer function pins search_path. Without it, a caller who can
-- create objects in a schema earlier on the path can shadow a table name
-- and have the function operate on theirs instead — the standard
-- privilege-escalation trick against SECURITY DEFINER.
-- ============================================================

create or replace function is_admin(p_user uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select coalesce((select p.is_admin from profiles p where p.id = p_user), false);
$$;

create or replace function require_admin()
returns profiles language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare me profiles;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if not me.is_admin then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;
  if me.status <> 'active' then
    raise exception 'Admin account is not active' using errcode = '42501';
  end if;
  return me;
end $$;

create or replace function log_admin_action(
  p_actor profiles,
  p_action text,
  p_target_type text,
  p_target_id uuid,
  p_target_label text,
  p_reason text,
  p_meta jsonb default '{}'::jsonb
) returns void language sql security definer
set search_path = public, pg_temp as $$
  insert into admin_actions (actor_id, actor_name, action, target_type, target_id, target_label, reason, meta)
  values (p_actor.id, p_actor.username, p_action, p_target_type, p_target_id, p_target_label,
          nullif(btrim(coalesce(p_reason, '')), ''), coalesce(p_meta, '{}'::jsonb));
$$;

-- Status follows credibility automatically, but never un-bans: a ban is a
-- human decision and outranks the arithmetic.
create or replace function enforce_status(p_user uuid)
returns void language sql security definer
set search_path = public, pg_temp as $$
  update profiles
     set status = case
                    when status = 'banned' then 'banned'
                    when credibility < -50 then 'suspended'
                    when credibility < -20 then 'restricted'
                    when credibility >= 0 and status in ('restricted','suspended') then 'active'
                    else status
                  end
   where id = p_user;
$$;

-- ============================================================
-- Vote side effects: counters and credibility move here, in a trigger,
-- so a compromised or buggy client cannot desync the scoreboard.
-- ============================================================
create or replace function apply_vote() returns trigger
language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  target_author uuid;
  delta_up   integer := 0;
  delta_down integer := 0;
begin
  if (tg_op = 'INSERT') then
    select author_id into target_author from reviews where id = new.review_id;
    if new.value = 1 then delta_up := 1; else delta_down := 1; end if;

  elsif (tg_op = 'DELETE') then
    select author_id into target_author from reviews where id = old.review_id;
    if old.value = 1 then delta_up := -1; else delta_down := -1; end if;

  else -- UPDATE (vote flipped)
    select author_id into target_author from reviews where id = new.review_id;
    if old.value = 1 then delta_up := -1; else delta_down := -1; end if;
    if new.value = 1 then delta_up := delta_up + 1; else delta_down := delta_down + 1; end if;
  end if;

  update reviews
     set upvotes   = greatest(0, upvotes + delta_up),
         downvotes = greatest(0, downvotes + delta_down)
   where id = coalesce(new.review_id, old.review_id);

  update profiles
     set upvotes_received   = greatest(0, upvotes_received + delta_up),
         downvotes_received = greatest(0, downvotes_received + delta_down),
         credibility        = credibility + (delta_up * 2) + (delta_down * -3)
   where id = target_author;

  perform enforce_status(target_author);
  return coalesce(new, old);
end $$;

drop trigger if exists votes_apply on votes;
create trigger votes_apply
  after insert or update or delete on votes
  for each row execute function apply_vote();

-- ============================================================
-- Publishing, removing and restoring a review move credibility.
-- Written as explicit transitions so that undoing a moderation action
-- returns exactly what it took. An asymmetric version (-25 to remove,
-- +10 to restore) quietly punishes people for a moderator's mistake.
-- ============================================================
create or replace function apply_review_status() returns trigger
language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  was review_status := case when tg_op = 'INSERT' then null else old.status end;
  now_ review_status := new.status;
  is_first boolean;
  gain integer := 0;
  verified_delta integer := 0;
begin
  if was is not distinct from now_ then return new; end if;

  if now_ = 'live' and (was is null or was in ('held', 'rejected')) then
    select not exists (
      select 1 from reviews
       where place_id = new.place_id and status = 'live' and id <> new.id
    ) into is_first;
    gain := 10 + (case when is_first then 5 else 0 end);
    verified_delta := 1;

  elsif was = 'live' and now_ = 'removed' then
    gain := -25;
    verified_delta := -1;

  elsif was = 'removed' and now_ = 'live' then
    gain := 25;                       -- exact undo of the removal
    verified_delta := 1;

  elsif was = 'live' and now_ in ('held', 'rejected') then
    gain := -10;                      -- exact undo of the publish
    verified_delta := -1;
  end if;

  if gain <> 0 or verified_delta <> 0 then
    update profiles
       set credibility = credibility + gain,
           verified_reviews = greatest(0, verified_reviews + verified_delta)
     where id = new.author_id;
    perform enforce_status(new.author_id);
  end if;

  return new;
end $$;

drop trigger if exists reviews_status_apply on reviews;
create trigger reviews_status_apply
  after insert or update of status on reviews
  for each row execute function apply_review_status();

-- Nobody may hand themselves privileges or points by updating their own
-- row. Column grants below already block it; this is the second lock, so
-- that a future "grant update on profiles" mistake is not instantly fatal.
create or replace function guard_profile_columns() returns trigger
language plpgsql
set search_path = public, pg_temp as $$
begin
  -- Only the client-facing roles are policed. Inside a SECURITY DEFINER
  -- function current_user is the owner, so the triggers and admin RPCs
  -- below pass straight through — no flag to set, nothing to leak into
  -- the rest of the request.
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if new.is_admin is distinct from old.is_admin
     or new.credibility is distinct from old.credibility
     or new.status is distinct from old.status
     or new.verified_reviews is distinct from old.verified_reviews
     or new.upvotes_received is distinct from old.upvotes_received
     or new.downvotes_received is distinct from old.downvotes_received then
    raise exception 'Protected profile columns may only be changed by the system'
      using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on profiles;
create trigger profiles_guard before update on profiles
  for each row execute function guard_profile_columns();

-- ============================================================
-- Registration
--
-- Called once, after the email OTP has been verified, when the person
-- picks a username. Admin status is decided here from the allowlist and
-- never from anything the client sends.
-- ============================================================
create or replace function ensure_profile(p_username text)
returns profiles language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  addr text;
  existing profiles;
  allow boolean;
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select * into existing from profiles where id = uid;
  if existing.id is not null then return existing; end if;

  if p_username is null or char_length(btrim(p_username)) < 3 then
    raise exception 'Username must be at least 3 characters';
  end if;
  if btrim(p_username) !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'Username may only contain letters, numbers and underscores';
  end if;

  select lower(email) into addr from auth.users where id = uid;
  select exists (select 1 from admin_allowlist a where a.email = addr) into allow;

  insert into profiles (id, username, is_admin)
  values (uid, btrim(p_username), coalesce(allow, false))
  returning * into existing;

  if existing.is_admin then
    perform log_admin_action(existing, 'admin.self_seeded', 'user', existing.id,
                             existing.username, 'Address is on the admin allowlist');
  end if;

  return existing;
end $$;

-- ============================================================
-- Signing in with a username
--
-- Supabase Auth authenticates by email, but people remember the name
-- they picked. This maps one to the other so the sign-in box can accept
-- either.
--
-- The trade-off, stated plainly: this lets anyone turn a username they
-- can see on the leaderboard into the email behind it. That is account
-- enumeration, and it is the price of username sign-in on a system whose
-- identity is an email address. It is a reasonable trade while the site
-- is small and every username is already public; before opening the doors
-- widely, either revoke execute on this function (sign-in by email only)
-- or put a rate limit in front of it.
-- ============================================================
create or replace function email_for_login(p_identifier text)
returns text language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare
  ident text := btrim(coalesce(p_identifier, ''));
  found text;
begin
  if ident = '' then return null; end if;
  if position('@' in ident) > 0 then return lower(ident); end if;

  select u.email::text into found
    from profiles p
    join auth.users u on u.id = p.id
   where lower(p.username) = lower(ident);

  return found;
end $$;

-- ============================================================
-- Admin: reviews
-- ============================================================
create or replace function admin_set_review_status(
  p_review uuid, p_status review_status, p_reason text default null
) returns void language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  me profiles := require_admin();
  target reviews;
  venue text;
begin
  select * into target from reviews where id = p_review;
  if target.id is null then raise exception 'Review not found'; end if;

  if p_status in ('removed', 'rejected')
     and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'A reason is required when removing or rejecting';
  end if;

  select name into venue from places where id = target.place_id;

  update reviews
     set status = p_status,
         moderation_reason = nullif(btrim(coalesce(p_reason, '')), ''),
         moderated_by = me.id,
         moderated_at = now()
   where id = p_review;

  perform log_admin_action(me, 'review.' || p_status::text, 'review', p_review,
                           venue, p_reason,
                           jsonb_build_object('from', target.status, 'to', p_status,
                                              'author', target.author_id));
end $$;

-- ============================================================
-- Admin: users
-- ============================================================
create or replace function admin_set_user_status(
  p_user uuid, p_status user_status, p_reason text default null
) returns void language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  me profiles := require_admin();
  target profiles;
begin
  select * into target from profiles where id = p_user;
  if target.id is null then raise exception 'User not found'; end if;

  -- Two guards that exist because of how this goes wrong in practice:
  -- an admin locking themselves out mid-incident, and two admins
  -- suspending each other in a disagreement.
  if target.id = me.id then
    raise exception 'You cannot change your own account status';
  end if;
  if target.is_admin then
    raise exception 'Remove admin rights before changing another admin''s status';
  end if;
  if p_status <> 'active' and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'A reason is required when restricting, suspending or banning';
  end if;

  update profiles
     set status = p_status,
         status_reason = nullif(btrim(coalesce(p_reason, '')), ''),
         status_changed_at = now(),
         status_changed_by = me.id
   where id = p_user;

  perform log_admin_action(me, 'user.' || p_status::text, 'user', p_user,
                           target.username, p_reason,
                           jsonb_build_object('from', target.status, 'to', p_status));
end $$;

create or replace function admin_adjust_credibility(
  p_user uuid, p_delta integer, p_reason text
) returns void language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  me profiles := require_admin();
  target profiles;
begin
  select * into target from profiles where id = p_user;
  if target.id is null then raise exception 'User not found'; end if;
  if p_delta = 0 then raise exception 'Adjustment cannot be zero'; end if;
  if abs(p_delta) > 5000 then raise exception 'Adjustment is capped at 5000 points'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'A reason is required for a credibility adjustment';
  end if;

  update profiles set credibility = credibility + p_delta where id = p_user;
  perform enforce_status(p_user);

  perform log_admin_action(me, 'user.credibility', 'user', p_user, target.username, p_reason,
                           jsonb_build_object('delta', p_delta,
                                              'from', target.credibility,
                                              'to', target.credibility + p_delta));
end $$;

-- Granting admin is itself an admin action, logged like any other. The
-- last-admin guard means the console cannot be used to orphan the site.
create or replace function admin_set_admin(
  p_user uuid, p_is_admin boolean, p_reason text
) returns void language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  me profiles := require_admin();
  target profiles;
  remaining integer;
begin
  select * into target from profiles where id = p_user;
  if target.id is null then raise exception 'User not found'; end if;
  if target.id = me.id and not p_is_admin then
    raise exception 'You cannot remove your own admin rights';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'A reason is required when changing admin rights';
  end if;
  if p_is_admin and target.status <> 'active' then
    raise exception 'Restore the account before granting admin rights';
  end if;

  if not p_is_admin then
    select count(*) into remaining from profiles where is_admin and id <> p_user;
    if remaining = 0 then raise exception 'There must be at least one admin'; end if;
  end if;

  update profiles set is_admin = p_is_admin where id = p_user;

  perform log_admin_action(me, case when p_is_admin then 'user.admin_granted' else 'user.admin_revoked' end,
                           'user', p_user, target.username, p_reason);
end $$;

-- Emails live in auth.users, which the client role cannot read. This is
-- the one door to them, and it only opens for an admin.
create or replace function admin_list_users()
returns table (
  id uuid, username text, email text, credibility integer, verified_reviews integer,
  upvotes_received integer, downvotes_received integer, status user_status,
  status_reason text, is_admin boolean, created_at timestamptz, review_count bigint
) language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  perform require_admin();
  return query
    select p.id, p.username, u.email::text, p.credibility, p.verified_reviews,
           p.upvotes_received, p.downvotes_received, p.status, p.status_reason,
           p.is_admin, p.created_at,
           (select count(*) from reviews r where r.author_id = p.id)
      from profiles p
      left join auth.users u on u.id = p.id
     order by p.created_at desc;
end $$;

-- ============================================================
-- Admin: venues
-- ============================================================
create or replace function admin_upsert_place(
  p_id uuid, p_name text, p_cuisine text, p_area text, p_address text,
  p_lat double precision, p_lng double precision, p_price_band smallint,
  p_reason text default null
) returns uuid language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  me profiles := require_admin();
  new_id uuid;
begin
  if p_id is null then
    insert into places (name, cuisine, area, address, lat, lng, price_band)
    values (btrim(p_name), nullif(btrim(coalesce(p_cuisine,'')),''), nullif(btrim(coalesce(p_area,'')),''),
            nullif(btrim(coalesce(p_address,'')),''), p_lat, p_lng, coalesce(p_price_band, 2))
    returning id into new_id;
    perform log_admin_action(me, 'place.created', 'place', new_id, btrim(p_name), p_reason);
  else
    update places
       set name = btrim(p_name),
           cuisine = nullif(btrim(coalesce(p_cuisine,'')),''),
           area = nullif(btrim(coalesce(p_area,'')),''),
           address = nullif(btrim(coalesce(p_address,'')),''),
           lat = p_lat, lng = p_lng,
           price_band = coalesce(p_price_band, price_band),
           updated_at = now()
     where id = p_id
    returning id into new_id;
    if new_id is null then raise exception 'Venue not found'; end if;
    perform log_admin_action(me, 'place.updated', 'place', new_id, btrim(p_name), p_reason);
  end if;
  return new_id;
end $$;

create or replace function admin_set_place_hidden(
  p_place uuid, p_hidden boolean, p_reason text default null
) returns void language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  me profiles := require_admin();
  target places;
begin
  select * into target from places where id = p_place;
  if target.id is null then raise exception 'Venue not found'; end if;
  if p_hidden and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'A reason is required when hiding a venue';
  end if;

  update places set hidden = p_hidden, updated_at = now() where id = p_place;
  perform log_admin_action(me, case when p_hidden then 'place.hidden' else 'place.restored' end,
                           'place', p_place, target.name, p_reason);
end $$;

-- Merging moves reviews onto the surviving venue. Where the same person
-- has reviewed both, the duplicate cannot move (one review per person per
-- venue is a hard constraint), so it is removed with a reason rather than
-- silently dropped or allowed to break the merge.
create or replace function admin_merge_places(
  p_from uuid, p_into uuid, p_reason text
) returns integer language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  me profiles := require_admin();
  src places;
  dst places;
  moved integer := 0;
  collided integer := 0;
begin
  if p_from = p_into then raise exception 'Cannot merge a venue into itself'; end if;
  select * into src from places where id = p_from;
  select * into dst from places where id = p_into;
  if src.id is null or dst.id is null then raise exception 'Venue not found'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'A reason is required for a merge';
  end if;

  with dupes as (
    select r.id from reviews r
     where r.place_id = p_from
       and exists (select 1 from reviews t where t.place_id = p_into and t.author_id = r.author_id)
  )
  update reviews set status = 'removed',
         moderation_reason = 'Duplicate review after venue merge',
         moderated_by = me.id, moderated_at = now()
   where id in (select id from dupes);
  get diagnostics collided = row_count;

  update reviews set place_id = p_into where place_id = p_from and status <> 'removed';
  get diagnostics moved = row_count;

  update places set hidden = true, merged_into = p_into, updated_at = now() where id = p_from;

  perform log_admin_action(me, 'place.merged', 'place', p_from, src.name, p_reason,
                           jsonb_build_object('into', p_into, 'into_name', dst.name,
                                              'reviews_moved', moved, 'duplicates_removed', collided));
  return moved;
end $$;

-- ============================================================
-- Row Level Security
-- ============================================================
alter table profiles       enable row level security;
alter table places         enable row level security;
alter table reviews        enable row level security;
alter table votes          enable row level security;
alter table admin_actions  enable row level security;
alter table admin_allowlist enable row level security;

-- Profiles: world-readable, and the ONLY thing a person may change about
-- their own row is the username. The column grant is the real lock —
-- an RLS policy cannot restrict which columns an update touches, and
-- "update your own row" without one lets anybody set is_admin = true.
drop policy if exists profiles_read on profiles;
create policy profiles_read on profiles for select using (true);

drop policy if exists profiles_update_self on profiles;
create policy profiles_update_self on profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists profiles_insert_self on profiles;
create policy profiles_insert_self on profiles for insert with check (auth.uid() = id);

-- Places: hidden and merged venues disappear for everyone but admins.
drop policy if exists places_read on places;
create policy places_read on places for select using (hidden = false or is_admin(auth.uid()));

-- Reviews: anyone reads live ones; authors read their own in any state;
-- admins read everything.
drop policy if exists reviews_read on reviews;
create policy reviews_read on reviews for select using (
  status = 'live' or author_id = auth.uid() or is_admin(auth.uid())
);

-- Only active accounts may write, only as themselves, and not more than
-- five times a day — the cheapest brake on a scripted flood.
drop policy if exists reviews_insert on reviews;
create policy reviews_insert on reviews for insert with check (
  author_id = auth.uid()
  and exists (select 1 from profiles p where p.id = auth.uid() and p.status = 'active')
  and (select count(*) from reviews r
        where r.author_id = auth.uid() and r.created_at > now() - interval '1 day') < 5
);

-- No direct update policy on reviews. Moderation goes through
-- admin_set_review_status(), which requires a reason and writes the log.
drop policy if exists reviews_admin_update on reviews;

-- Votes: you cannot vote on your own review, and you must be at Regular
-- tier (50 pts) to downvote.
drop policy if exists votes_read on votes;
create policy votes_read on votes for select using (true);

drop policy if exists votes_insert on votes;
create policy votes_insert on votes for insert with check (
  voter_id = auth.uid()
  and not exists (select 1 from reviews r where r.id = review_id and r.author_id = auth.uid())
  and exists (
    select 1 from profiles p
     where p.id = auth.uid() and p.status = 'active'
       and (value = 1 or p.credibility >= 50)
  )
);

drop policy if exists votes_delete on votes;
create policy votes_delete on votes for delete using (voter_id = auth.uid());

drop policy if exists votes_update on votes;
create policy votes_update on votes for update using (voter_id = auth.uid()) with check (
  voter_id = auth.uid()
  and exists (
    select 1 from profiles p
     where p.id = auth.uid() and p.status = 'active'
       and (value = 1 or p.credibility >= 50)
  )
);

-- Audit log: admins read it, nobody writes it directly.
drop policy if exists admin_actions_read on admin_actions;
create policy admin_actions_read on admin_actions for select using (is_admin(auth.uid()));

-- Allowlist: not readable by clients at all. It is a list of addresses
-- that become administrators — exactly the list a phisher would want.
drop policy if exists admin_allowlist_none on admin_allowlist;

-- ============================================================
-- Grants
--
-- RLS decides which ROWS. Grants decide which COLUMNS and which verbs.
-- Both are needed; either alone leaves a hole.
-- ============================================================
grant usage on schema public to anon, authenticated;

grant select on profiles to anon, authenticated;
revoke update on profiles from anon, authenticated;
grant update (username) on profiles to authenticated;
grant insert on profiles to authenticated;

grant select on places to anon, authenticated;
revoke insert, update, delete on places from anon, authenticated;

grant select, insert on reviews to authenticated;
grant select on reviews to anon;
revoke update, delete on reviews from anon, authenticated;

grant select, insert, update, delete on votes to authenticated;
grant select on votes to anon;

grant select on admin_actions to authenticated;
revoke insert, update, delete on admin_actions from anon, authenticated;

revoke all on admin_allowlist from anon, authenticated;

-- Definer functions are the only way in to anything privileged.
revoke all on function
  admin_set_review_status(uuid, review_status, text),
  admin_set_user_status(uuid, user_status, text),
  admin_adjust_credibility(uuid, integer, text),
  admin_set_admin(uuid, boolean, text),
  admin_list_users(),
  admin_upsert_place(uuid, text, text, text, text, double precision, double precision, smallint, text),
  admin_set_place_hidden(uuid, boolean, text),
  admin_merge_places(uuid, uuid, text),
  ensure_profile(text),
  email_for_login(text)
from public;

grant execute on function
  admin_set_review_status(uuid, review_status, text),
  admin_set_user_status(uuid, user_status, text),
  admin_adjust_credibility(uuid, integer, text),
  admin_set_admin(uuid, boolean, text),
  admin_list_users(),
  admin_upsert_place(uuid, text, text, text, text, double precision, double precision, smallint, text),
  admin_set_place_hidden(uuid, boolean, text),
  admin_merge_places(uuid, uuid, text),
  ensure_profile(text)
to authenticated;

-- Sign-in happens before you are authenticated, so this one is open to
-- the anon role by necessity. See the note above it.
grant execute on function email_for_login(text) to anon, authenticated;

-- Internal helpers are not callable from a client at all.
revoke all on function log_admin_action(profiles, text, text, uuid, text, text, jsonb),
  require_admin(), enforce_status(uuid)
from public, anon, authenticated;

-- ============================================================
-- Leaderboard view — restricted accounts lose their place on the board.
-- ============================================================
create or replace view leaderboard as
  select id, username, credibility, verified_reviews, upvotes_received, downvotes_received
    from profiles
   where status = 'active' and is_admin = false
   order by credibility desc;

grant select on leaderboard to anon, authenticated;
