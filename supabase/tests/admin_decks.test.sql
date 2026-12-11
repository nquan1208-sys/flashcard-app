begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('22000000-0000-4000-8000-000000000001', 'ph022-admin-a@example.test'),
  ('22000000-0000-4000-8000-000000000002', 'ph022-admin-b@example.test'),
  ('22000000-0000-4000-8000-000000000003', 'ph022-learner@example.test');
update public.account_access set role = 'admin'
where user_id in ('22000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000002');

select set_config('test.official_before', (select count(*)::text from public.decks where kind = 'official'), true);
select set_config('test.cards_before', (select count(*)::text from public.cards c join public.decks d on d.id = c.deck_id where d.kind = 'official'), true);
insert into public.levels (id, code, name, is_active) values
  ('22000000-0000-4000-8000-000000000011', 'PH022', 'PH022 level', true),
  ('22000000-0000-4000-8000-000000000012', 'PH022-OFF', 'PH022 inactive level', false);
insert into public.topics (id, slug, name, name_en, is_active) values
  ('22000000-0000-4000-8000-000000000013', 'ph022', 'Chủ đề kiểm thử', 'PH022 Topic', true),
  ('22000000-0000-4000-8000-000000000014', 'ph022-off', 'PH022 inactive topic', null, false);
insert into public.decks (id, owner_id, kind, status, title, level_id, topic_id) values
  ('22000000-0000-4000-8000-000000000021', '22000000-0000-4000-8000-000000000001',
    'official', 'published', 'PH022 published', null, null),
  ('22000000-0000-4000-8000-000000000022', '22000000-0000-4000-8000-000000000001',
    'personal', 'active', 'PH022 personal', null, null);
insert into public.decks (owner_id, kind, status, title, title_en, level_id, topic_id)
select '22000000-0000-4000-8000-000000000001', 'official', 'draft', 'Bộ kiểm thử',
  'PH022 English ' || n, '22000000-0000-4000-8000-000000000011', '22000000-0000-4000-8000-000000000013'
from generate_series(1, 26) n;
insert into public.media_assets (id, scope, bucket_id, object_path, mime_type, size_bytes, status)
values ('22000000-0000-4000-8000-000000000031', 'official', 'official-media',
  'ph022-cover.png', 'image/png', 100, 'ready');
update public.decks set cover_asset_id = '22000000-0000-4000-8000-000000000031', updated_at = 'infinity'
where id = '22000000-0000-4000-8000-000000000021';
update public.decks set updated_at = 'infinity' where title_en = 'PH022 English 26';
insert into public.cards (deck_id) values
  ('22000000-0000-4000-8000-000000000021'), ('22000000-0000-4000-8000-000000000022');

set local role anon;
select throws_ok('select public.admin_deck_overview()', '42501', null, 'Guests cannot execute admin overview');
select results_eq($$select title::text from public.decks where title like 'PH022%' or title_en like 'PH022%'$$,
  $$values ('PH022 published'::text)$$, 'Public reads expose only the published official fixture');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '22000000-0000-4000-8000-000000000003', true);
select throws_ok('select public.admin_deck_detail(null)', 'PT403', null, 'Learners cannot read admin catalogs');
select throws_ok($$select public.admin_create_deck('test', null, null, null, null, null)$$,
  'PT403', null, 'Learners cannot create official decks');

select set_config('request.jwt.claim.sub', '22000000-0000-4000-8000-000000000001', true);
select is((public.admin_deck_overview()->>'official_count')::bigint,
  current_setting('test.official_before')::bigint + 27, 'Overview counts only official decks');
select is((public.admin_deck_overview()->>'card_count')::bigint,
  current_setting('test.cards_before')::bigint + 1, 'Overview excludes personal cards');
select is(jsonb_array_length(public.admin_deck_overview()->'recent'), 4, 'Overview limits recent decks');
select is(jsonb_path_query_first(public.admin_deck_overview(), '$.recent[*] ? (@.title == "PH022 published").cover_asset_id'),
  '"22000000-0000-4000-8000-000000000031"'::jsonb, 'Recent decks include the cover asset ID');
select is(jsonb_path_query_first(public.admin_deck_overview(), '$.recent[*] ? (@.title_en == "PH022 English 26").cover_asset_id'),
  'null'::jsonb, 'Recent decks include a null cover field for decks without one');
select is(public.admin_list_decks('PH022 published', null, null, null, 1)->'rows'->0->'cover_asset_id',
  '"22000000-0000-4000-8000-000000000031"'::jsonb, 'Filtered decks include the cover asset ID');
select is(public.admin_list_decks('PH022 English 26', null, null, null, 1)->'rows'->0->'cover_asset_id',
  'null'::jsonb, 'Filtered decks include a null cover field for decks without one');
select is((public.admin_list_decks('ph022 english', null, null, null, 1)->>'total')::integer, 26,
  'Search matches English titles and returns total across pages');
select is(jsonb_array_length(public.admin_list_decks('ph022 topic', 'draft',
  '22000000-0000-4000-8000-000000000011', '22000000-0000-4000-8000-000000000013', 1)->'rows'), 25,
  'English topic search combines with all filters on the first page');
select is(jsonb_array_length(public.admin_list_decks('chủ đề kiểm thử', 'draft',
  '22000000-0000-4000-8000-000000000011', '22000000-0000-4000-8000-000000000013', 2)->'rows'), 1,
  'Vietnamese topic search returns the last row on page two');
select is((public.admin_list_decks('ph022 topic', 'published', null, null, 1)->>'total')::integer, 0,
  'Nonmatching status excludes search matches');
select throws_ok($$select public.admin_deck_detail('22000000-0000-4000-8000-000000000022')$$,
  'PT404', null, 'Admin detail hides personal decks even from their admin owner');
select ok(not exists (select 1 from jsonb_array_elements(public.admin_deck_detail(null)->'levels') as level
  where level->>'id' = '22000000-0000-4000-8000-000000000012'), 'Catalog excludes inactive levels');

select throws_ok($$select public.admin_create_deck(E' \t\n ', null, null, null,
  '22000000-0000-4000-8000-000000000011', null)$$, 'PT400', null, 'Blank Vietnamese title is rejected');
select throws_ok($$select public.admin_create_deck('test', null, null, null,
  '22000000-0000-4000-8000-000000000012', null)$$, 'PT400', null, 'Inactive level is rejected');
select throws_ok($$select public.admin_create_deck('test', null, null, null,
  '22000000-0000-4000-8000-000000000011', '22000000-0000-4000-8000-000000000014')$$,
  'PT400', null, 'Inactive topic is rejected');
select set_config('test.created_deck', public.admin_create_deck('  Bản nháp  ', '  Draft  ', ' ', ' English description ',
  '22000000-0000-4000-8000-000000000011', null)->>'id', true);
select is((select row(owner_id::text, kind::text, status::text, title::text, title_en::text, description::text, description_en::text, row_version)
  from public.decks where id = current_setting('test.created_deck')::uuid),
  row('22000000-0000-4000-8000-000000000001'::text, 'official'::text, 'draft'::text, 'Bản nháp'::text, 'Draft'::text,
    null::text, 'English description'::text, 1::bigint), 'Create assigns owner, normalizes text and creates an official draft');

select is((public.admin_deck_detail('22000000-0000-4000-8000-000000000021')->'deck'->>'row_version')::bigint,
  1::bigint, 'First admin opens published deck at version one');
select set_config('request.jwt.claim.sub', '22000000-0000-4000-8000-000000000002', true);
select is((public.admin_update_deck('22000000-0000-4000-8000-000000000021', 1, 'PH022 winning edit',
  null, null, null, '22000000-0000-4000-8000-000000000011', null)->>'row_version')::bigint,
  2::bigint, 'Second admin advances the version');
select set_config('request.jwt.claim.sub', '22000000-0000-4000-8000-000000000001', true);
select throws_ok($$select public.admin_update_deck('22000000-0000-4000-8000-000000000021', 1, 'Stale edit',
  null, null, null, '22000000-0000-4000-8000-000000000011', null)$$, 'PT409', null, 'Stale edit loses');
select throws_ok($$select public.admin_update_deck('22000000-0000-4000-8000-000000000022', 1, 'Personal edit',
  null, null, null, '22000000-0000-4000-8000-000000000011', null)$$, 'PT404', null, 'Admin cannot edit a personal deck');
select is((select title::text from public.decks where id = '22000000-0000-4000-8000-000000000021'),
  'PH022 winning edit', 'Winning metadata remains publicly readable');
select is((select status::text from public.decks where id = '22000000-0000-4000-8000-000000000021'),
  'published', 'Metadata edit preserves the published state');

reset role;
select results_eq($$select action::text, actor_id::text, changes->>'row_version' from public.admin_audit_logs
  where target_id in ('22000000-0000-4000-8000-000000000021', current_setting('test.created_deck')::uuid) order by id$$,
  $$values ('deck.create'::text, '22000000-0000-4000-8000-000000000001'::text, '1'::text),
           ('deck.update'::text, '22000000-0000-4000-8000-000000000002'::text, '2'::text)$$,
  'Audit records only committed changes with the correct actors');

create function pg_temp.fail_admin_audit() returns trigger language plpgsql as $$
begin
  raise sqlstate 'PT500' using message = 'Audit failure';
end;
$$;
create trigger test_fail_admin_audit before insert on public.admin_audit_logs
  for each row execute function pg_temp.fail_admin_audit();
set local role authenticated;
select throws_ok($$select public.admin_update_deck('22000000-0000-4000-8000-000000000021', 2, 'Rollback this edit',
  null, null, null, '22000000-0000-4000-8000-000000000011', null)$$, 'PT500', 'Audit failure',
  'Audit failure rejects the edit');
select is((select row_version from public.decks where id = '22000000-0000-4000-8000-000000000021'),
  2::bigint, 'Audit failure rolls back the version change');

reset role;
update public.account_access set status = 'locked' where user_id = '22000000-0000-4000-8000-000000000001';
update public.account_access set role = 'learner' where user_id = '22000000-0000-4000-8000-000000000002';
set local role authenticated;
select throws_ok('select public.admin_deck_overview()', 'PT403', null, 'Previously active admin is denied when locked');
select set_config('request.jwt.claim.sub', '22000000-0000-4000-8000-000000000002', true);
select throws_ok($$select public.admin_list_decks('', null, null, null, 1)$$, 'PT403', null,
  'Previously active admin is denied after demotion');

select * from finish();
rollback;
