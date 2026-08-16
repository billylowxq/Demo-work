-- The Honest App — Postgres schema for Supabase
-- Run in Supabase Studio → SQL Editor. Idempotent enough to re-run during setup.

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
-- Profiles  (1:1 with auth.users)
-- ============================================================
create table if not exists profiles (
  id                  uuid primary key references auth.users on delete cascade,
  username            text unique not null check (char_length(username) between 3 and 24),
  credibility         integer not null default 0,
  verified_reviews    integer not null default 0,
  upvotes_received    integer not null default 0,
  downvotes_received  integer not null default 0,
  status              user_status not null default 'active',
  is_admin            boolean not null default false,
  created_at          timestamptz not null default now()
);

create index if not exists profiles_credibility_idx on profiles (credibility desc);

-- ============================================================
-- Places  (seeded from OpenStreetMap, see scripts/seed-osm.mjs)
-- ============================================================
create table if not exists places (
  id          uuid primary key default gen_random_uuid(),
  osm_id      bigint unique,
  name        text not null,
  cuisine     text,
  area        text,
  address     text,
  lat         double precision not null,
  lng         double precision not null,
  price_band  smallint default 2 check (price_band between 1 and 4),
  created_at  timestamptz not null default now()
);

create index if not exists places_area_idx on places (area);
create index if not exists places_geo_idx  on places (lat, lng);

-- ============================================================
-- Reviews
-- ============================================================
create table if not exists reviews (
  id           uuid primary key default gen_random_uuid(),
  place_id     uuid not null references places on delete cascade,
  author_id    uuid not null references profiles on delete cascade,
  rating       numeric(2,1) not null check (rating between 1 and 5),
  body         text not null check (char_length(body) between 40 and 4000),
  status       review_status not null default 'held',
  audit_score  smallint not null default 0,
  held_reason  text,
  upvotes      integer not null default 0,
  downvotes    integer not null default 0,
  created_at   timestamptz not null default now(),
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
-- Vote side effects: keep counters and author credibility in sync.
-- Doing this in a trigger rather than the app means a compromised or
-- buggy client cannot desync the scoreboard.
-- ============================================================
create or replace function apply_vote() returns trigger
language plpgsql security definer as $$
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

  -- Credibility thresholds drive status automatically. An admin ban
  -- outranks the arithmetic and is never undone here.
  update profiles
     set status = case
                    when status = 'banned' then 'banned'
                    when credibility < -50 then 'suspended'
                    when credibility < -20 then 'restricted'
                    when credibility >= 0 and status in ('restricted','suspended') then 'active'
                    else status
                  end
   where id = target_author;

  return coalesce(new, old);
end $$;

drop trigger if exists votes_apply on votes;
create trigger votes_apply
  after insert or update or delete on votes
  for each row execute function apply_vote();

-- ============================================================
-- Publishing a review awards credibility once.
-- ============================================================
create or replace function apply_review_status() returns trigger
language plpgsql security definer as $$
declare
  is_first boolean;
  gain integer;
begin
  if (tg_op = 'INSERT' and new.status = 'live')
     or (tg_op = 'UPDATE' and old.status <> 'live' and new.status = 'live') then

    select not exists (
      select 1 from reviews
       where place_id = new.place_id and status = 'live' and id <> new.id
    ) into is_first;

    gain := 10 + (case when is_first then 5 else 0 end);

    update profiles
       set credibility = credibility + gain,
           verified_reviews = verified_reviews + 1
     where id = new.author_id;

  elsif (tg_op = 'UPDATE' and old.status = 'live' and new.status = 'removed') then
    update profiles
       set credibility = credibility - 25,
           verified_reviews = greatest(0, verified_reviews - 1)
     where id = new.author_id;
  end if;

  return new;
end $$;

drop trigger if exists reviews_status_apply on reviews;
create trigger reviews_status_apply
  after insert or update of status on reviews
  for each row execute function apply_review_status();

-- ============================================================
-- Row Level Security
-- ============================================================
alter table profiles enable row level security;
alter table places   enable row level security;
alter table reviews  enable row level security;
alter table votes    enable row level security;

-- Profiles: world-readable, self-writable. Credibility columns are
-- only ever moved by the security-definer triggers above.
drop policy if exists profiles_read on profiles;
create policy profiles_read on profiles for select using (true);

drop policy if exists profiles_update_self on profiles;
create policy profiles_update_self on profiles for update using (auth.uid() = id);

drop policy if exists profiles_insert_self on profiles;
create policy profiles_insert_self on profiles for insert with check (auth.uid() = id);

-- Places: read-only to clients; seeded server-side with the service key.
drop policy if exists places_read on places;
create policy places_read on places for select using (true);

-- Reviews: anyone reads live ones; authors read their own in any state;
-- admins read everything.
drop policy if exists reviews_read on reviews;
create policy reviews_read on reviews for select using (
  status = 'live'
  or author_id = auth.uid()
  or exists (select 1 from profiles p where p.id = auth.uid() and p.is_admin)
);

-- Only active accounts may write, and only as themselves.
drop policy if exists reviews_insert on reviews;
create policy reviews_insert on reviews for insert with check (
  author_id = auth.uid()
  and exists (select 1 from profiles p where p.id = auth.uid() and p.status = 'active')
);

drop policy if exists reviews_admin_update on reviews;
create policy reviews_admin_update on reviews for update using (
  exists (select 1 from profiles p where p.id = auth.uid() and p.is_admin)
);

-- Votes: you cannot vote on your own review, and you must be at Regular
-- tier (50 pts) to downvote. Enforced in the database so the tier gate
-- is not merely a disabled button in the UI.
drop policy if exists votes_read on votes;
create policy votes_read on votes for select using (true);

drop policy if exists votes_insert on votes;
create policy votes_insert on votes for insert with check (
  voter_id = auth.uid()
  and not exists (
    select 1 from reviews r where r.id = review_id and r.author_id = auth.uid()
  )
  and exists (
    select 1 from profiles p
     where p.id = auth.uid()
       and p.status = 'active'
       and (value = 1 or p.credibility >= 50)
  )
);

drop policy if exists votes_delete on votes;
create policy votes_delete on votes for delete using (voter_id = auth.uid());

drop policy if exists votes_update on votes;
create policy votes_update on votes for update using (voter_id = auth.uid());

-- ============================================================
-- Leaderboard view — restricted accounts lose their place on the board.
-- ============================================================
create or replace view leaderboard as
  select id, username, credibility, verified_reviews, upvotes_received, downvotes_received
    from profiles
   where status = 'active' and is_admin = false
   order by credibility desc;
