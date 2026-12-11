begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('12000000-0000-4000-8000-000000000001', 'content-a@example.test'),
  ('12000000-0000-4000-8000-000000000002', 'content-b@example.test'),
  ('12000000-0000-4000-8000-000000000003', 'content-admin@example.test');

update public.account_access set role = 'admin'
where user_id = '12000000-0000-4000-8000-000000000003';

insert into public.levels (code, name, is_active) values
  ('PH01_2_ON', 'Active', true), ('PH01_2_OFF', 'Inactive', false);
insert into public.topics (slug, name, is_active) values
  ('ph01-2-on', 'Active', true), ('ph01-2-off', 'Inactive', false);

insert into public.media_assets (id, owner_id, scope, bucket_id, object_path, mime_type, size_bytes)
values ('12000000-0000-4000-8000-000000000020', '12000000-0000-4000-8000-000000000001',
  'personal', 'test', 'ph01-2-avatar', 'image/png', 100);

select lives_ok($$update public.profiles set avatar_asset_id = '12000000-0000-4000-8000-000000000020'
  where id = '12000000-0000-4000-8000-000000000001'$$, 'A profile can reference an existing asset');
select throws_ok($$update public.profiles set avatar_asset_id = gen_random_uuid()
  where id = '12000000-0000-4000-8000-000000000001'$$, '23503', null, 'Avatar asset must exist');
select throws_ok($$insert into public.media_assets (scope, bucket_id, object_path, mime_type, size_bytes)
  values ('personal', 'test', 'unowned', 'image/png', 100)$$, '23514', null, 'Personal asset needs an owner');
select throws_ok($$insert into public.media_assets (scope, bucket_id, object_path, mime_type, size_bytes)
  values ('official', 'test', 'invalid', 'text/plain', 100)$$, '23514', null, 'Media accepts only supported images');
select throws_ok($$insert into public.media_assets (scope, bucket_id, object_path, mime_type, size_bytes)
  values ('official', 'test', 'oversize', 'image/webp', 5242881)$$, '23514', null, 'Image size is limited to 5 MiB');
select throws_ok($$insert into public.media_assets (scope, bucket_id, object_path, mime_type, size_bytes)
  values ('official', 'test', 'ph01-2-avatar', 'image/png', 100)$$, '23505', null, 'Storage object keys are unique');

create temporary table content_fixtures (
  deck_id uuid, owner_id uuid, kind public.deck_kind, status public.deck_status,
  title varchar(100), card_id uuid, revision_id uuid
);

insert into content_fixtures values
  ('12000000-0000-4000-8000-000000000101', '12000000-0000-4000-8000-000000000003',
   'official', 'published', 'PH01.2 official published', '12000000-0000-4000-8000-000000000201', '12000000-0000-4000-8000-000000000301'),
  ('12000000-0000-4000-8000-000000000102', '12000000-0000-4000-8000-000000000003',
   'official', 'draft', 'PH01.2 official draft', '12000000-0000-4000-8000-000000000202', '12000000-0000-4000-8000-000000000302'),
  ('12000000-0000-4000-8000-000000000103', '12000000-0000-4000-8000-000000000003',
   'official', 'archived', 'PH01.2 official archived', '12000000-0000-4000-8000-000000000203', '12000000-0000-4000-8000-000000000303'),
  ('12000000-0000-4000-8000-000000000104', '12000000-0000-4000-8000-000000000003',
   'official', 'withdrawn', 'PH01.2 official withdrawn', '12000000-0000-4000-8000-000000000204', '12000000-0000-4000-8000-000000000304'),
  ('12000000-0000-4000-8000-000000000105', '12000000-0000-4000-8000-000000000001',
   'personal', 'archived', 'PH01.2 personal A', '12000000-0000-4000-8000-000000000205', '12000000-0000-4000-8000-000000000305'),
  ('12000000-0000-4000-8000-000000000106', '12000000-0000-4000-8000-000000000002',
   'personal', 'active', 'PH01.2 personal B', '12000000-0000-4000-8000-000000000206', '12000000-0000-4000-8000-000000000306'),
  ('12000000-0000-4000-8000-000000000107', '12000000-0000-4000-8000-000000000003',
   'personal', 'active', 'PH01.2 personal admin', '12000000-0000-4000-8000-000000000207', '12000000-0000-4000-8000-000000000307');

insert into public.decks (id, owner_id, kind, status, title)
select deck_id, owner_id, kind, status, title from content_fixtures;

select lives_ok($$insert into public.cards (id, deck_id)
  select card_id, deck_id from content_fixtures$$, 'Cards can start as drafts with no revision');
select lives_ok($$insert into public.card_revisions (card_id, revision_number, front_text, back_text_en)
  select card_id, 10, '学校', 'School' from content_fixtures limit 1$$,
  'An English-only answer satisfies the revision constraint');
delete from public.card_revisions where revision_number = 10;

select lives_ok($$update public.profiles set locale = 'en'
  where id = '12000000-0000-4000-8000-000000000001'$$, 'English is a supported profile locale');
select throws_ok($$update public.profiles set locale = 'ja'
  where id = '12000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'Japanese vocabulary is supported as content, not as a profile locale');
select lives_ok($$insert into public.card_revisions (id, card_id, revision_number, front_text, back_text)
  select revision_id, card_id, 1, title, 'Answer' from content_fixtures$$, 'Draft cards accept their first revision');
select lives_ok($$insert into public.card_revisions (id, card_id, revision_number, front_text, back_text)
  values ('12000000-0000-4000-8000-000000000308', '12000000-0000-4000-8000-000000000201', 2,
    'PH01.2 pending edit', 'New answer')$$, 'A published deck card can have a pending edit');
select lives_ok($$update public.cards set current_revision_id = '12000000-0000-4000-8000-000000000301',
  draft_revision_id = '12000000-0000-4000-8000-000000000308', status = 'active'
  where id = '12000000-0000-4000-8000-000000000201'$$, 'Both revision pointers can reference the same card');
select throws_ok($$update public.cards set current_revision_id = '12000000-0000-4000-8000-000000000302'
  where id = '12000000-0000-4000-8000-000000000201'$$, '23503', null, 'Current revision must belong to the card');
select throws_ok($$update public.cards set draft_revision_id = '12000000-0000-4000-8000-000000000302'
  where id = '12000000-0000-4000-8000-000000000201'$$, '23503', null, 'Draft revision must belong to the card');
select throws_ok($$update public.cards set status = 'active'
  where id = '12000000-0000-4000-8000-000000000202'$$, '23514', null, 'An active card needs a current revision');
select throws_ok($$update public.decks set status = 'published'
  where id = '12000000-0000-4000-8000-000000000105'$$, '23514', null, 'Personal decks cannot be published');
select throws_ok($$insert into public.card_revisions (card_id, revision_number, front_text, back_text)
  values ('12000000-0000-4000-8000-000000000201', 1, 'Prompt', 'Answer')$$,
  '23505', null, 'Revision numbers are unique within a card');
select throws_ok($$insert into public.card_revisions (card_id, revision_number, front_text, back_text)
  values ('12000000-0000-4000-8000-000000000201', 3, '  ', 'Answer')$$,
  '23514', null, 'A revision needs text or an image on the front');
select throws_ok($$insert into public.card_revisions (card_id, revision_number, front_text)
  values ('12000000-0000-4000-8000-000000000201', 3, 'Prompt')$$,
  '23514', null, 'A revision needs text or an image on the back');

select is(
  (select count(*) from pg_class where relrowsecurity and oid in (
    'public.levels'::regclass, 'public.topics'::regclass, 'public.media_assets'::regclass,
    'public.decks'::regclass, 'public.cards'::regclass, 'public.card_revisions'::regclass
  )),
  6::bigint, 'RLS is enabled on all six tables'
);
select ok(not exists (
  select 1
  from unnest(array['anon', 'authenticated']) as caller
  cross join unnest(array['levels', 'topics', 'media_assets', 'decks', 'cards', 'card_revisions']) as table_name
  where has_table_privilege(caller, 'public.' || table_name, 'INSERT, UPDATE, DELETE, TRUNCATE')
), 'Public client roles have no direct write grants');

set local role anon;
select results_eq($$select code::text from public.levels where code like 'PH01_2_%'$$,
  $$values ('PH01_2_ON'::text)$$, 'Guests read active levels');
select results_eq($$select slug::text from public.topics where slug like 'ph01-2-%'$$,
  $$values ('ph01-2-on'::text)$$, 'Guests read active topics');
select results_eq($$select title::text from public.decks where title like 'PH01.2 %'$$,
  $$values ('PH01.2 official published'::text)$$, 'Guests only read published official decks');
select throws_ok('select id from public.cards', '42501', null, 'Guests have no card SELECT grant');
select throws_ok('select id from public.card_revisions', '42501', null, 'Guests have no revision SELECT grant');
select throws_ok('select id from public.media_assets', '42501', null, 'Guests cannot read asset metadata');

set local role authenticated;
set local request.jwt.claim.sub = '12000000-0000-4000-8000-000000000001';
select results_eq($$select title::text from public.decks where title like 'PH01.2 %' order by id$$,
  $$values ('PH01.2 official published'::text), ('PH01.2 personal A')$$,
  'Learner A reads their archived deck and the public deck');
select results_eq($$select right(id::text, 3) from public.cards where id::text like '12000000-%'$$,
  $$values ('205'::text)$$, 'Learner A only reads cards in their own deck');
select results_eq($$select front_text::text from public.card_revisions where front_text like 'PH01.2 %'$$,
  $$values ('PH01.2 personal A'::text)$$, 'Learner A only reads revisions in their own deck');
select throws_ok('select id from public.media_assets', '42501', null, 'Even the asset owner cannot read metadata directly');

set local request.jwt.claim.sub = '12000000-0000-4000-8000-000000000002';
select is_empty($$select id from public.decks where id = '12000000-0000-4000-8000-000000000105'$$,
  'Learner B cannot read the deck of A by ID');
select is_empty($$select id from public.card_revisions where id = '12000000-0000-4000-8000-000000000305'$$,
  'Learner B cannot read a revision of A by ID');

set local request.jwt.claim.sub = '12000000-0000-4000-8000-000000000003';
select results_eq($$select title::text from public.decks where title like 'PH01.2 %' order by id$$,
  $$values ('PH01.2 official published'::text), ('PH01.2 official draft'), ('PH01.2 official archived'),
    ('PH01.2 official withdrawn'), ('PH01.2 personal admin')$$,
  'Admin reads all official deck states and only their own personal deck');
select results_eq($$select right(id::text, 3) from public.cards where id::text like '12000000-%' order by id$$,
  $$values ('201'::text), ('202'), ('203'), ('204'), ('207')$$,
  'Admin reads cards in official decks and their own personal deck');
select results_eq($$select front_text::text from public.card_revisions where front_text like 'PH01.2 %' order by id$$,
  $$values ('PH01.2 official published'::text), ('PH01.2 official draft'), ('PH01.2 official archived'),
    ('PH01.2 official withdrawn'), ('PH01.2 personal admin'), ('PH01.2 pending edit')$$,
  'Admin reads official revisions including pending edits and their own personal revisions');
select throws_ok('select id from public.media_assets', '42501', null, 'Application admin cannot read asset metadata directly');
select throws_ok($$update public.decks set title = 'Changed'$$, '42501', null, 'Application admin cannot write directly');

reset role;
update public.account_access set status = 'locked'
where user_id = '12000000-0000-4000-8000-000000000003';
set local role authenticated;
select results_eq($$select title::text from public.decks where title like 'PH01.2 %'$$,
  $$values ('PH01.2 official published'::text)$$, 'Locked admin only reads public decks with the same claims');
select is_empty($$select id from public.cards where id::text like '12000000-%'$$, 'Locked admin cannot read cards');
select is_empty($$select id from public.card_revisions where front_text like 'PH01.2 %'$$, 'Locked admin cannot read revisions');

reset role;
update public.account_access set status = 'deleting'
where user_id = '12000000-0000-4000-8000-000000000003';
set local role authenticated;
select results_eq($$select title::text from public.decks where title like 'PH01.2 %'$$,
  $$values ('PH01.2 official published'::text)$$, 'Deleting admin only reads public decks with the same claims');
select is_empty($$select id from public.cards where id::text like '12000000-%'$$, 'Deleting admin cannot read cards');
select is_empty($$select id from public.card_revisions where front_text like 'PH01.2 %'$$, 'Deleting admin cannot read revisions');

reset role;
update public.account_access set role = 'learner', status = 'active'
where user_id = '12000000-0000-4000-8000-000000000003';
set local role authenticated;
select results_eq(
  $$select role::text, status::text from public.account_access$$,
  $$values ('learner'::text, 'active'::text)$$, 'A demoted admin sees the current role with the same claims');
select results_eq($$select title::text from public.decks where title like 'PH01.2 official%'$$,
  $$values ('PH01.2 official published'::text)$$, 'A demoted admin only reads public official decks');
select is_empty($$select id from public.cards where id::text like '12000000-%' and right(id::text, 3) <> '207'$$,
  'A demoted admin cannot read official cards');
select is_empty($$select id from public.card_revisions where front_text like 'PH01.2 %' and front_text <> 'PH01.2 personal admin'$$,
  'A demoted admin cannot read official revisions');

select * from finish();
rollback;
