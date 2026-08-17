-- Security proof for supabase/schema.sql.
--
-- Everything here runs as the `authenticated` role, the same role a
-- browser gets, so a policy or grant that is merely decorative fails
-- loudly. Run with scripts/test-rls.sh.

\set ON_ERROR_STOP off
\set QUIET on
\pset pager off
set client_min_messages = notice;

-- ---------------------------------------------------------------
-- Harness
-- ---------------------------------------------------------------
create or replace function t_expect_error(p_sql text, p_label text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
    raise notice 'FAIL  %  <- expected a refusal, the statement succeeded', p_label;
  exception
    when others then
      raise notice 'PASS  %', p_label;
  end;
end $$;

create or replace function t_expect_ok(p_sql text, p_label text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
    raise notice 'PASS  %', p_label;
  exception
    when others then
      raise notice 'FAIL  %  <- %', p_label, left(sqlerrm, 90);
  end;
end $$;

create or replace function t_check(p_ok boolean, p_label text, p_detail text default '') returns void
language plpgsql as $$
declare line text;
begin
  line := p_label || case when coalesce(p_detail,'') <> '' then '  (' || p_detail || ')' else '' end;
  raise notice '%', case when p_ok then 'PASS  ' else 'FAIL  ' end || line;
end $$;

create or replace function t_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), false);
end $$;

-- ---------------------------------------------------------------
-- Fixtures (as owner: this is the seeding a real project does)
-- ---------------------------------------------------------------
truncate admin_actions, votes, reviews, places, profiles, admin_allowlist restart identity cascade;
delete from auth.users;

insert into admin_allowlist (email, note) values ('billy@ark.tg', 'founder');

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'billy@ark.tg'),
  ('22222222-2222-2222-2222-222222222222', 'alice@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'mallory@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'second-admin@example.com'),
  ('55555555-5555-5555-5555-555555555555', 'newcomer@example.com'),
  ('66666666-6666-6666-6666-666666666666', 'flooder@example.com');

insert into places (id, name, cuisine, area, address, lat, lng, price_band) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Yut Kee', 'Hainanese', 'Chow Kit', '1 Jalan Kamunting', 3.16, 101.69, 1),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Yut Kee Restaurant', 'Hainanese', 'Chow Kit', '1 Jln Kamunting', 3.16, 101.69, 1),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'Village Park', 'Nasi Lemak', 'Damansara', '5 SS21', 3.13, 101.62, 1),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'Chocha', 'Modern', 'Chinatown', '156 Petaling', 3.14, 101.69, 3),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'LOKL', 'Cafe', 'Chinatown', '30 Ho Kow', 3.14, 101.70, 2),
  ('aaaaaaaa-0000-0000-0000-000000000006', 'Dewakan', 'Fine Dining', 'KLCC', 'Naza Tower', 3.15, 101.71, 4),
  ('aaaaaaaa-0000-0000-0000-000000000007', 'Merchants Lane', 'Cafe', 'Chinatown', '150 Petaling', 3.14, 101.70, 2);

\echo ''
\echo '--- registration and the allowlist ---'
set role authenticated;

select t_as('11111111-1111-1111-1111-111111111111');
select t_expect_ok($$select ensure_profile('billy_admin')$$, 'allowlisted address can register');
select t_check((select is_admin from profiles where username = 'billy_admin'),
               'allowlisted address becomes an admin');

select t_as('22222222-2222-2222-2222-222222222222');
select t_expect_ok($$select ensure_profile('alice_kl')$$, 'ordinary address can register');
select t_check(not (select is_admin from profiles where username = 'alice_kl'),
               'ordinary address does NOT become an admin');


select t_as('33333333-3333-3333-3333-333333333333');
select t_expect_ok($$select ensure_profile('mallory')$$, 'second ordinary address can register');
select t_as('44444444-4444-4444-4444-444444444444');
select t_expect_ok($$select ensure_profile('deputy')$$, 'fourth address can register');

-- Charset and length are checked on a fresh account: ensure_profile is
-- idempotent and returns early for anyone who already has a profile.
select t_as('55555555-5555-5555-5555-555555555555');
select t_expect_error($$select ensure_profile('bad name!')$$, 'username charset is enforced');
select t_expect_error($$select ensure_profile('ab')$$, 'username length is enforced');
select t_expect_error($$select ensure_profile('alice_kl')$$, 'usernames are unique');
select t_as(null);
select t_expect_error($$select ensure_profile('nobody_home')$$, 'a signed-out caller cannot register');

\echo ''
\echo '--- signing in by username ---'
select t_check(email_for_login('alice_kl') = 'alice@example.com',
               'a username resolves to its email',
               coalesce(email_for_login('alice_kl'), 'null'));
select t_check(email_for_login('ALICE_KL') = 'alice@example.com',
               'the lookup is case-insensitive');
select t_check(email_for_login('someone@else.com') = 'someone@else.com',
               'an email passes straight through');
select t_check(email_for_login('nobody_at_all') is null,
               'an unknown username resolves to nothing');
select t_check(email_for_login('') is null, 'an empty identifier resolves to nothing');

\echo ''
\echo '--- a user cannot promote or pay themselves ---'
select t_as('33333333-3333-3333-3333-333333333333');
select t_expect_error(
  $$update profiles set is_admin = true where id = '33333333-3333-3333-3333-333333333333'$$,
  'cannot make themselves an admin');
select t_expect_error(
  $$update profiles set credibility = 99999 where id = '33333333-3333-3333-3333-333333333333'$$,
  'cannot award themselves credibility');
select t_expect_error(
  $$update profiles set status = 'active' where id = '33333333-3333-3333-3333-333333333333'$$,
  'cannot rewrite their own status');
select t_expect_error(
  $$update profiles set verified_reviews = 500 where id = '33333333-3333-3333-3333-333333333333'$$,
  'cannot inflate their verified-review count');
select t_expect_ok(
  $$update profiles set username = 'mallory_kl' where id = '33333333-3333-3333-3333-333333333333'$$,
  'CAN change their own username');
-- RLS makes this a no-op rather than an error: the row is simply not
-- visible to the update, so nothing changes. Assert the outcome.
update profiles set username = 'pwned' where id = '22222222-2222-2222-2222-222222222222';
select t_check((select username from profiles where id = '22222222-2222-2222-2222-222222222222') = 'alice_kl',
               'cannot rename someone else',
               (select username from profiles where id = '22222222-2222-2222-2222-222222222222'));

\echo ''
\echo '--- admin RPCs refuse non-admins ---'
select t_expect_error(
  $$select admin_set_user_status('22222222-2222-2222-2222-222222222222', 'banned', 'because')$$,
  'non-admin cannot ban anyone');
select t_expect_error(
  $$select admin_adjust_credibility('33333333-3333-3333-3333-333333333333', 5000, 'lol')$$,
  'non-admin cannot adjust credibility');
select t_expect_error(
  $$select admin_set_admin('33333333-3333-3333-3333-333333333333', true, 'lol')$$,
  'non-admin cannot grant admin');
select t_expect_error($$select admin_list_users()$$, 'non-admin cannot read the user list with emails');
select t_expect_error($$select * from admin_allowlist$$, 'non-admin cannot read the admin allowlist');
select t_check((select count(*) from admin_actions) = 0, 'non-admin sees an empty audit log');

\echo ''
\echo '--- writing reviews ---'
select t_as('22222222-2222-2222-2222-222222222222');
select t_expect_ok(
  $$insert into reviews (place_id, author_id, rating, body, status, audit_score)
    values ('aaaaaaaa-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222',4.0,
            'Queued 20 minutes on a Saturday. Roti babi at RM16, still the best version in town.','live',88)$$,
  'author can publish a review');
select t_check((select credibility from profiles where username = 'alice_kl') = 15,
               'publishing the first review on a venue pays 10 + 5',
               (select credibility::text from profiles where username = 'alice_kl'));
select t_expect_error(
  $$insert into reviews (place_id, author_id, rating, body, status)
    values ('aaaaaaaa-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222',5.0,
            'Second bite at the same cherry, which the unique constraint should stop dead.','live')$$,
  'one review per person per venue');
select t_expect_error(
  $$insert into reviews (place_id, author_id, rating, body, status)
    values ('aaaaaaaa-0000-0000-0000-000000000003','33333333-3333-3333-3333-333333333333',5.0,
            'Writing this while signed in as somebody else entirely, which must fail.','live')$$,
  'cannot post a review as another account');

\echo ''
\echo '--- voting ---'
select t_as('33333333-3333-3333-3333-333333333333');
select t_expect_ok(
  $$insert into votes (review_id, voter_id, value)
    select id, '33333333-3333-3333-3333-333333333333', 1 from reviews limit 1$$,
  'a newcomer can upvote');
select t_check((select credibility from profiles where username = 'alice_kl') = 17,
               'an upvote pays the author 2',
               (select credibility::text from profiles where username = 'alice_kl'));
select t_expect_error(
  $$update votes set value = -1 where voter_id = '33333333-3333-3333-3333-333333333333'$$,
  'a newcomer cannot downvote (tier gate)');
select t_as('22222222-2222-2222-2222-222222222222');
select t_expect_error(
  $$insert into votes (review_id, voter_id, value)
    select id, '22222222-2222-2222-2222-222222222222', 1 from reviews limit 1$$,
  'cannot vote on your own review');

\echo ''
\echo '--- moderation, as the admin ---'
select t_as('11111111-1111-1111-1111-111111111111');
select t_expect_error(
  $$select admin_set_review_status((select id from reviews limit 1), 'removed', '   ')$$,
  'removing a review demands a reason');
select t_expect_ok(
  $$select admin_set_review_status((select id from reviews limit 1), 'removed', 'Paid placement')$$,
  'admin can remove a review');
select t_check((select credibility from profiles where username = 'alice_kl') = -8,
               'removal costs the author 25',
               (select credibility::text from profiles where username = 'alice_kl'));
select t_expect_ok(
  $$select admin_set_review_status((select id from reviews limit 1), 'live', 'Appeal upheld')$$,
  'admin can restore a removed review');
select t_check((select credibility from profiles where username = 'alice_kl') = 17,
               'restoring returns exactly what removal took',
               (select credibility::text from profiles where username = 'alice_kl'));
-- Three, not two: seeding the first admin from the allowlist is itself
-- an auditable event, and logging it is the point.
select t_check((select count(*) from admin_actions) = 3,
               'both moderation actions were logged, plus the admin seeding',
               (select string_agg(action, ', ' order by id) from admin_actions));
select t_check((select reason from admin_actions where action = 'review.removed') = 'Paid placement',
               'the reason is stored with the action');
select t_check((select actor_name from admin_actions where action = 'review.removed') = 'billy_admin',
               'the actor is stored with the action');

\echo ''
\echo '--- the audit log cannot be doctored ---'
select t_expect_error(
  $$update admin_actions set reason = 'nothing to see here' where id = 1$$,
  'an admin cannot edit the audit log');
select t_expect_error($$delete from admin_actions where id = 1$$, 'an admin cannot delete from the audit log');
select t_expect_error(
  $$insert into admin_actions (actor_name, action, target_type) values ('ghost','forged','system')$$,
  'nobody can forge an audit entry');

\echo ''
\echo '--- guards against admins going wrong ---'
select t_expect_error(
  $$select admin_set_user_status('11111111-1111-1111-1111-111111111111', 'banned', 'oops')$$,
  'an admin cannot change their own status');
select t_expect_ok(
  $$select admin_set_admin('44444444-4444-4444-4444-444444444444', true, 'Second pair of hands')$$,
  'admin can promote a deputy');
select t_expect_error(
  $$select admin_set_user_status('44444444-4444-4444-4444-444444444444', 'suspended', 'disagreement')$$,
  'an admin cannot suspend another admin');
select t_expect_error(
  $$select admin_set_admin('11111111-1111-1111-1111-111111111111', false, 'demoting myself')$$,
  'an admin cannot revoke their own rights');
select t_expect_ok(
  $$select admin_set_admin('44444444-4444-4444-4444-444444444444', false, 'No longer needed')$$,
  'admin can demote a deputy');
select t_expect_error(
  $$select admin_adjust_credibility('22222222-2222-2222-2222-222222222222', 999999, 'jackpot')$$,
  'credibility adjustments are capped');
select t_expect_ok(
  $$select admin_adjust_credibility('22222222-2222-2222-2222-222222222222', 200, 'Contest win')$$,
  'admin can make a bounded, reasoned adjustment');

\echo ''
\echo '--- banning ---'
select t_expect_ok(
  $$select admin_set_user_status('33333333-3333-3333-3333-333333333333', 'banned', 'Review farm')$$,
  'admin can ban a user');
select t_as('33333333-3333-3333-3333-333333333333');
select t_expect_error(
  $$insert into reviews (place_id, author_id, rating, body, status)
    values ('aaaaaaaa-0000-0000-0000-000000000003','33333333-3333-3333-3333-333333333333',5.0,
            'Posting anyway from a banned account, which the insert policy must refuse.','live')$$,
  'a banned account cannot post');
select t_check((select count(*) from leaderboard where username = 'mallory_kl') = 0,
               'a banned account drops off the leaderboard');

\echo ''
\echo '--- venues ---'
select t_as('11111111-1111-1111-1111-111111111111');
select t_expect_ok(
  $$select admin_upsert_place(null, 'New Kopitiam', 'Kopitiam', 'Pudu', '12 Jalan Pudu', 3.14, 101.71, 1::smallint, 'Missing from OSM')$$,
  'admin can add a venue');
select t_expect_ok(
  $$select admin_set_place_hidden('aaaaaaaa-0000-0000-0000-000000000003', true, 'Permanently closed')$$,
  'admin can hide a venue');
select t_as('22222222-2222-2222-2222-222222222222');
select t_check((select count(*) from places where id = 'aaaaaaaa-0000-0000-0000-000000000003') = 0,
               'a hidden venue is invisible to a normal user');
select t_as('11111111-1111-1111-1111-111111111111');
select t_check((select count(*) from places where id = 'aaaaaaaa-0000-0000-0000-000000000003') = 1,
               'a hidden venue is still visible to an admin');
select t_expect_ok(
  $$select admin_merge_places('aaaaaaaa-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000001','Duplicate listing')$$,
  'admin can merge duplicate venues');
select t_expect_error(
  $$select admin_upsert_place(null, 'Nowhere', null, null, null, 999, 999, 2::smallint, 'bad coords')$$,
  'coordinates are validated');
select t_as('22222222-2222-2222-2222-222222222222');
select t_expect_error(
  $$update places set name = 'Vandalised' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$,
  'a normal user cannot edit a venue');

\echo ''
\echo '--- flood control ---'
select t_as('66666666-6666-6666-6666-666666666666');
select t_expect_ok($$select ensure_profile('flooder')$$, 'flooder registers');
do $$
declare v uuid;
begin
  for v in select id from places where hidden = false order by name limit 5 loop
    insert into reviews (place_id, author_id, rating, body, status, audit_score)
    values (v, '66666666-6666-6666-6666-666666666666', 4.0,
            'Padding this out past the forty character minimum so the insert is accepted by the check.', 'live', 80);
  end loop;
end $$;
select t_check((select count(*) from reviews where author_id = '66666666-6666-6666-6666-666666666666') = 5,
               'five reviews in a day are allowed',
               (select count(*)::text from reviews where author_id = '66666666-6666-6666-6666-666666666666'));
select t_expect_error(
  $$insert into reviews (place_id, author_id, rating, body, status)
    select id, '66666666-6666-6666-6666-666666666666', 4.0,
           'The sixth review of the day, which the insert policy is supposed to refuse outright.', 'live'
      from places where hidden = false and id not in
        (select place_id from reviews where author_id = '66666666-6666-6666-6666-666666666666') limit 1$$,
  'the sixth review in a day is refused');

\echo ''
\echo '--- appeals ---'
select t_as('11111111-1111-1111-1111-111111111111');
select t_expect_ok(
  $$select admin_set_user_status('33333333-3333-3333-3333-333333333333', 'active', 'Appeal upheld')$$,
  'admin can lift a ban');
select t_check((select status from profiles where id = '33333333-3333-3333-3333-333333333333')::text = 'active',
               'the lifted ban actually took',
               (select status::text from profiles where id = '33333333-3333-3333-3333-333333333333'));
select t_check((select count(*) from admin_actions) >= 8,
               'every admin action so far is in the log',
               (select count(*)::text from admin_actions));

reset role;
\echo ''
\echo '--- summary ---'
