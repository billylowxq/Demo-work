-- Local-only stand-in for the parts of Supabase that schema.sql leans on.
--
-- Supabase supplies the auth schema, the anon/authenticated/service_role
-- roles, and auth.uid(). None of that exists in a bare Postgres, so this
-- file fakes exactly those three things and nothing else — the schema
-- under test is byte-for-byte the one that runs in production.
--
-- Never run this against a real Supabase project.

do $$ begin create role anon nologin;          exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin;  exception when duplicate_object then null; end $$;

create schema if not exists auth;

create table if not exists auth.users (
  id    uuid primary key default gen_random_uuid(),
  email text unique not null
);

-- Supabase reads the subject out of the request JWT. The tests set the
-- same GUC by hand to impersonate a signed-in user.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

grant usage on schema auth to anon, authenticated, service_role;
