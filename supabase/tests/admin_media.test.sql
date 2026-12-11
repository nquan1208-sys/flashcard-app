begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('24000000-0000-4000-8000-000000000001', 'ph024-admin@example.test'),
  ('24000000-0000-4000-8000-000000000002', 'ph024-learner@example.test');
update public.account_access set role = 'admin' where user_id = '24000000-0000-4000-8000-000000000001';

insert into public.media_assets (id, scope, owner_id, bucket_id, object_path, mime_type, size_bytes, status, created_at)
select ('24000000-0000-4000-8000-00000000000' || suffix)::uuid, scope::public.asset_scope,
  case when scope = 'personal' then '24000000-0000-4000-8000-000000000002'::uuid end,
  'official-media', 'ph024-' || suffix, 'image/png', 100, status::public.asset_status,
  now() - age::interval
from (values
  ('3', 'official', 'ready', '2 days'),
  ('4', 'official', 'ready', '2 days'),
  ('5', 'official', 'pending', '2 days'),
  ('6', 'personal', 'ready', '2 days'),
  ('7', 'official', 'ready', '12 hours'),
  ('8', 'official', 'ready', '2 days'),
  ('9', 'official', 'pending_delete', '1 hour')
) as assets(suffix, scope, status, age);

select ok(not (select public from storage.buckets where id = 'official-media'), 'Official bucket is private');
select ok(not has_function_privilege('authenticated', 'public.claim_official_image_cleanup()', 'EXECUTE'),
  'Application users cannot claim cleanup');
select ok(not has_function_privilege('authenticated', 'public.finish_official_image_cleanup(uuid)', 'EXECUTE'),
  'Application users cannot finalize cleanup');

set local role authenticated;
select set_config('request.jwt.claim.sub', '24000000-0000-4000-8000-000000000002', true);
select throws_ok($$select public.admin_read_image('24000000-0000-4000-8000-000000000003')$$,
  'PT403', null, 'Learners cannot resolve official images');

select set_config('request.jwt.claim.sub', '24000000-0000-4000-8000-000000000001', true);
select throws_ok($$select public.admin_read_image('24000000-0000-4000-8000-000000000006')$$,
  'PT404', null, 'Admins cannot resolve personal images');
select throws_ok($$select public.admin_read_image('24000000-0000-4000-8000-000000000003')$$,
  'PT404', null, 'Unattached official images cannot be resolved');

select set_config('test.level', (public.admin_deck_detail(null)->'levels'->0->>'id'), true);
select set_config('test.deck', public.admin_create_deck('PH024', null, null, null,
  current_setting('test.level')::uuid, null, '{"cover_asset_id":"24000000-0000-4000-8000-000000000003"}')->>'id', true);
select is(public.admin_deck_detail(current_setting('test.deck')::uuid)->'deck'->>'cover_asset_id',
  '24000000-0000-4000-8000-000000000003', 'Deck detail includes the saved cover');
select is(public.admin_read_image('24000000-0000-4000-8000-000000000003')->>'object_path', 'ph024-3',
  'A cover on an official draft is readable by an active admin');
select throws_ok($$select public.admin_update_deck(current_setting('test.deck')::uuid, 1, 'PH024', null, null, null,
  current_setting('test.level')::uuid, null, '{"cover_asset_id":"24000000-0000-4000-8000-000000000005"}')$$,
  'PT400', 'Image is unavailable', 'Pending uploads cannot be attached');
select throws_ok($$select public.admin_update_deck(current_setting('test.deck')::uuid, 1, 'PH024', null, null, null,
  current_setting('test.level')::uuid, null, '{"cover_asset_id":"24000000-0000-4000-8000-000000000006"}')$$,
  'PT400', 'Image is unavailable', 'Personal images cannot be attached');
select throws_ok($$select public.admin_update_deck(current_setting('test.deck')::uuid, 1, 'PH024', null, null, null,
  current_setting('test.level')::uuid, null, '{"cover_asset_id":false}')$$,
  'PT400', 'Invalid image selection', 'Invalid asset IDs are rejected as input errors');
select lives_ok($$select public.admin_update_deck(current_setting('test.deck')::uuid, 1, 'PH024 edit', null, null, null,
  current_setting('test.level')::uuid, null)$$, 'Text-only updates retain existing images');
select throws_ok($$select public.admin_update_deck(current_setting('test.deck')::uuid, 1, 'PH024', null, null, null,
  current_setting('test.level')::uuid, null, '{"cover_asset_id":null}')$$, 'PT409', null,
  'A stale image edit cannot clear the cover');
select is(public.admin_deck_detail(current_setting('test.deck')::uuid)->'deck'->>'cover_asset_id',
  '24000000-0000-4000-8000-000000000003', 'The saved cover remains after failed saves');
select lives_ok($$select public.admin_update_deck(current_setting('test.deck')::uuid, 2, 'PH024 edit', null, null, null,
  current_setting('test.level')::uuid, null, '{"cover_asset_id":null}')$$, 'An explicit null detaches the cover');

select lives_ok($$select public.admin_save_card(current_setting('test.deck')::uuid, null, 3, 'general',
  '{"front_asset_id":"24000000-0000-4000-8000-000000000004","back_asset_id":"24000000-0000-4000-8000-000000000007"}')$$,
  'A general card can use separate images as its only content');
select set_config('test.card', public.admin_list_cards(current_setting('test.deck')::uuid)->'rows'->0->>'id', true);
select is(public.admin_list_cards(current_setting('test.deck')::uuid)->'rows'->0->>'front_asset_id',
  '24000000-0000-4000-8000-000000000004', 'Admin card rows include image IDs');
select throws_ok($$select public.admin_save_card(current_setting('test.deck')::uuid, current_setting('test.card')::uuid,
  1, 'general', '{"front_asset_id":null}')$$, 'PT400', 'frontRequired', 'Removing the only content of a face fails');
select lives_ok($$select public.admin_save_card(current_setting('test.deck')::uuid, current_setting('test.card')::uuid,
  1, 'general', '{"front_asset_id":null,"front_text":"Question","back_asset_id":null,"back_text_en":"Answer"}')$$,
  'Removing images creates a new revision');
select throws_ok($$select public.admin_read_image('24000000-0000-4000-8000-000000000004')$$,
  'PT404', null, 'Historical-only images are retained without admin preview access');

reset role;
update public.account_access set role = 'learner' where user_id = '24000000-0000-4000-8000-000000000001';
set local role authenticated;
select throws_ok($$select public.admin_read_image('24000000-0000-4000-8000-000000000003')$$,
  'PT403', null, 'A previously issued session is denied after revocation');
reset role;

select set_eq(
  $$select object_path from public.claim_official_image_cleanup() where object_path like 'ph024-%'$$,
  $$values ('ph024-3'::text), ('ph024-5'), ('ph024-8'), ('ph024-9')$$,
  'Cleanup claims removed, stale pending, old orphans and interrupted cleanup, and skips historical and personal images');
select is((select status::text from public.media_assets where object_path = 'ph024-8'), 'pending_delete',
  'Cleanup marks an asset before deleting its object');
select throws_ok($$select private.lock_official_images(array['24000000-0000-4000-8000-000000000008'::uuid])$$,
  'PT400', 'Image is unavailable', 'A claimed asset cannot be attached by another save');
select ok(public.finish_official_image_cleanup('24000000-0000-4000-8000-000000000005'),
  'An interrupted upload with no object can be finalized');
select ok(public.finish_official_image_cleanup('24000000-0000-4000-8000-000000000005'),
  'Finishing the same cleanup again is safe');
select is((select count(*) from public.card_revisions where front_asset_id = '24000000-0000-4000-8000-000000000004'),
  1::bigint, 'Old card revisions still reference their images');

select * from finish();
rollback;
