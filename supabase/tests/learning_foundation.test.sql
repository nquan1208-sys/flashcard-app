begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create temporary table learners (user_id uuid, deck_id uuid, card_id uuid, revision_id uuid,
  session_id uuid, item_id uuid);
insert into learners
select md5('ph13-user-' || n)::uuid, md5('ph13-deck-' || n)::uuid,
  md5('ph13-card-' || n)::uuid, md5('ph13-revision-' || n)::uuid,
  md5('ph13-session-' || n)::uuid, md5('ph13-item-' || n)::uuid
from generate_series(1, 3) as n;

insert into auth.users (id, email)
select user_id, user_id || '@ph13.example.test' from learners;
update public.account_access set role = 'admin' where user_id = md5('ph13-user-3')::uuid;

insert into public.decks (id, owner_id, kind, status, title)
select deck_id, user_id, 'personal', 'active', 'PH01.3 test' from learners;
insert into public.cards (id, deck_id) select card_id, deck_id from learners;
insert into public.card_revisions (id, card_id, revision_number, front_text, back_text)
select revision_id, card_id, 1, 'Prompt', 'Answer' from learners;

insert into public.user_decks (user_id, deck_id, status, removed_at)
select user_id, deck_id, 'removed', now() from learners;
insert into public.card_progress (user_id, card_id, deck_id, learning_generation, scheduler_version)
select user_id, card_id, deck_id, 1, 'test' from learners;
insert into public.card_notes (user_id, card_id, body)
select user_id, card_id, 'Private note' from learners;
insert into public.study_sessions (id, user_id, deck_id, mode, direction, reading_visibility, writer_device_id)
select session_id, user_id, deck_id, 'new_cards', 'japanese_to_vietnamese', 'on_tap', gen_random_uuid()
from learners;
insert into public.study_session_items (id, session_id, user_id, card_id, deck_id, card_revision_id,
  learning_generation, position)
select item_id, session_id, user_id, card_id, deck_id, revision_id, 1, 0 from learners;
insert into public.review_events (user_id, session_item_id, client_event_id, attempt, rating,
  expected_progress_version, writer_epoch, scheduler_version, previous_progress, resulting_progress,
  next_due_at, study_local_date, study_timezone)
select user_id, item_id, item_id, 1, 3, 0, 1, 'test', '{}', '{}', now(), current_date, 'UTC'
from learners;
insert into public.admin_audit_logs (actor_id, action, target_type)
values (md5('ph13-user-3')::uuid, 'test', 'account');
insert into public.account_deletion_jobs (user_id, subject_auth_user_id, status)
values (md5('ph13-user-1')::uuid, md5('ph13-user-1')::uuid, 'failed');

select is((select count(*) from pg_tables
  where schemaname = 'public' and tablename in (
    'profiles', 'account_access', 'levels', 'topics', 'media_assets', 'decks', 'cards', 'card_revisions',
    'user_decks', 'card_progress', 'card_notes', 'study_sessions', 'study_session_items',
    'review_events', 'admin_audit_logs', 'account_deletion_jobs'
  )), 16::bigint, 'All 16 application tables exist');

select throws_ok($$update public.card_progress set user_id = md5('ph13-user-2')::uuid
  where user_id = md5('ph13-user-1')::uuid$$, '23503', null, 'Progress needs matching membership');
select throws_ok($$update public.card_progress set card_id = md5('ph13-card-2')::uuid
  where user_id = md5('ph13-user-1')::uuid$$, '23503', null, 'Progress card belongs to its deck');
select throws_ok($$update public.study_session_items set user_id = md5('ph13-user-2')::uuid
  where id = md5('ph13-item-1')::uuid$$, '23503', null, 'Item owner must match session owner');
select throws_ok($$update public.study_session_items set deck_id = md5('ph13-deck-2')::uuid
  where id = md5('ph13-item-1')::uuid$$, '23503', null, 'Item deck must match card deck');
select throws_ok($$update public.study_session_items set card_revision_id = md5('ph13-revision-2')::uuid
  where id = md5('ph13-item-1')::uuid$$, '23503', null, 'Item revision must belong to its card');
select throws_ok($$update public.review_events set user_id = md5('ph13-user-2')::uuid
  where user_id = md5('ph13-user-1')::uuid$$, '23503', null, 'Review owner must match item owner');

select throws_ok(format($query$insert into public.review_events
  select (jsonb_populate_record(null::public.review_events, %L)).*$query$,
  to_jsonb(e) || jsonb_build_object('id', gen_random_uuid(), 'attempt', 2)),
  '23505', null, 'Client event ID is unique per user')
from public.review_events e where user_id = md5('ph13-user-1')::uuid;
select throws_ok(format($query$insert into public.review_events
  select (jsonb_populate_record(null::public.review_events, %L)).*$query$,
  to_jsonb(e) || jsonb_build_object('id', gen_random_uuid(), 'client_event_id', gen_random_uuid())),
  '23505', null, 'Review attempt is unique per item')
from public.review_events e where user_id = md5('ph13-user-1')::uuid;

prepare new_session (public.study_mode, public.study_status, timestamptz) as
  insert into public.study_sessions (user_id, mode, status, ended_at, direction, reading_visibility, writer_device_id)
  values (md5('ph13-user-1')::uuid, $1, $2, $3, 'japanese_to_vietnamese', 'on_tap', gen_random_uuid());
select throws_ok($$execute new_session('due_review', 'paused', null)$$,
  '23505', null, 'Paused and active scheduled sessions share the same limit');
select lives_ok($$execute new_session('free_practice', 'active', null)$$,
  'Free practice can coexist with a scheduled session');
select lives_ok($$execute new_session('new_cards', 'completed', now())$$,
  'Completed sessions do not count toward the open limit');
deallocate new_session;

select throws_ok($$insert into public.account_deletion_jobs (user_id)
  values (md5('ph13-user-1')::uuid)$$, '23505', null, 'Failed deletion jobs still block duplicates');
select lives_ok($$insert into public.account_deletion_jobs (user_id, status, completed_at)
  values (md5('ph13-user-1')::uuid, 'completed', now())$$, 'Completed jobs can coexist with unfinished jobs');

create temporary table learning_tables (name text, client_readable boolean);
insert into learning_tables values
  ('user_decks', true), ('card_progress', true), ('card_notes', true), ('study_sessions', true),
  ('study_session_items', true), ('review_events', true), ('admin_audit_logs', false),
  ('account_deletion_jobs', false);
grant select on learning_tables to anon, authenticated;

select ok(c.relrowsecurity, name || ' has RLS enabled')
from learning_tables join pg_class c on c.oid = format('public.%I', name)::regclass;
select ok(not has_table_privilege(role_name, format('public.%I', name),
  'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'), role_name || ' has no write grants on ' || name)
from learning_tables cross join (values ('anon'), ('authenticated')) as roles(role_name);

set local role anon;
select throws_ok(format('select * from public.%I', name),
  '42501', null, 'Guest cannot read ' || name)
from learning_tables;

set local role authenticated;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{}';

select set_config('request.jwt.claim.sub', md5('ph13-user-1')::uuid::text, true);
select results_eq(format('select distinct user_id from public.%I', name),
  array[auth.uid()], 'Learner A reads only own rows from ' || name)
from learning_tables where client_readable;

select set_config('request.jwt.claim.sub', md5('ph13-user-2')::uuid::text, true);
select results_eq(format('select distinct user_id from public.%I', name),
  array[auth.uid()], 'Learner B reads only own rows from ' || name)
from learning_tables where client_readable;

select set_config('request.jwt.claim.sub', md5('ph13-user-3')::uuid::text, true);
select results_eq(format('select distinct user_id from public.%I', name),
  array[auth.uid()], 'Admin reads only own rows from ' || name)
from learning_tables where client_readable;
select throws_ok(format('select * from public.%I', name),
  '42501', null, 'Even admin cannot read ' || name)
from learning_tables where not client_readable;

reset role;
update public.account_access set status = 'locked' where user_id = md5('ph13-user-3')::uuid;
set local role authenticated;
select is_empty(format('select * from public.%I', name),
  'Locked account loses access to ' || name || ' with the same JWT claims')
from learning_tables where client_readable;

reset role;
update public.account_access set status = 'deleting' where user_id = md5('ph13-user-3')::uuid;
set local role authenticated;
select is_empty(format('select * from public.%I', name),
  'Deleting account loses access to ' || name || ' with the same JWT claims')
from learning_tables where client_readable;

reset role;
select * from finish();
rollback;
