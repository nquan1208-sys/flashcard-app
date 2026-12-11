begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('25000000-0000-4000-8000-000000000001', 'ph025-admin@example.test'),
  ('25000000-0000-4000-8000-000000000002', 'ph025-learner@example.test');
update public.account_access set role = 'admin' where user_id = '25000000-0000-4000-8000-000000000001';

select set_config('test.deck', '25000000-0000-4000-8000-000000000010', true);
select set_config('test.empty', '25000000-0000-4000-8000-000000000011', true);
select set_config('test.card', md5('ph025-card1')::uuid::text, true);
select set_config('test.old_revision', md5('ph025-revision1')::uuid::text, true);
select set_config('test.learner', '25000000-0000-4000-8000-000000000002', true);
select set_config('test.admin', '25000000-0000-4000-8000-000000000001', true);

insert into public.media_assets (id, scope, bucket_id, object_path, mime_type, size_bytes, status)
select md5('ph025-image' || n)::uuid, 'official', 'official-media', 'ph025-image' || n, 'image/png', 100, 'ready'
from generate_series(0, 7) as images(n);

insert into public.decks (id, owner_id, kind, status, title, title_en, level_id, topic_id, cover_asset_id)
select id, current_setting('test.admin')::uuid, 'official', 'draft', title, title_en,
  (select id from public.levels where is_active order by id limit 1),
  (select id from public.topics where is_active order by id limit 1), md5('ph025-image0')::uuid
from (values
  (current_setting('test.deck')::uuid, 'PH025 Tiếng Việt', 'PH025 English'),
  (current_setting('test.empty')::uuid, 'PH025 Empty', null)
) as decks(id, title, title_en);
insert into public.cards (id, deck_id, sort_order)
select md5('ph025-card' || n)::uuid, current_setting('test.deck')::uuid, n
from generate_series(1, 6) as cards(n);
insert into public.card_revisions (id, card_id, revision_number, front_text, reading, back_text_en, front_asset_id)
select md5('ph025-revision' || n)::uuid, md5('ph025-card' || n)::uuid, 1, '猫 ' || n, 'ねこ',
  'Cat ' || n, md5('ph025-image' || n)::uuid
from generate_series(1, 6) as cards(n);
update public.cards c set draft_revision_id = r.id
from public.card_revisions r where c.id = r.card_id and c.deck_id = current_setting('test.deck')::uuid;

create function pg_temp.reject_publication_audit()
returns trigger language plpgsql as $$
begin
  if current_setting('test.reject_audit', true) = 'yes' and new.action in ('deck.publish', 'card.publish') then
    raise exception 'Audit denied by fixture';
  end if;
  return new;
end;
$$;
create trigger reject_publication_audit before insert on public.admin_audit_logs
for each row execute function pg_temp.reject_publication_audit();

set local role anon;
select throws_ok($$select public.get_public_deck(current_setting('test.deck')::uuid)$$, 'PT404', null,
  'Guests cannot open a draft');
select throws_ok($$select public.admin_publish_deck(current_setting('test.deck')::uuid, 1, '[]')$$,
  '42501', null, 'Guests cannot publish');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.learner'), true);
select throws_ok($$select public.get_public_deck(current_setting('test.deck')::uuid)$$, 'PT404', null,
  'Learners cannot open a draft');
select throws_ok($$select public.admin_publish_deck(current_setting('test.deck')::uuid, 1, '[]')$$,
  'PT403', null, 'Learners cannot publish');
select set_config('request.jwt.claim.sub', current_setting('test.admin'), true);
select set_config('test.selection', (
  select jsonb_agg(jsonb_build_object('id', row->'id', 'row_version', row->'row_version') order by position)
  from jsonb_array_elements(public.admin_list_cards(current_setting('test.deck')::uuid)->'rows')
    with ordinality as preview(row, position)
)::text, true);
select throws_ok($$select public.admin_publish_deck(current_setting('test.empty')::uuid, 1, '[]')$$,
  'PT400', 'emptyPreview', 'Empty decks cannot publish');
select throws_ok($$select public.admin_publish_deck(current_setting('test.deck')::uuid, 0,
  current_setting('test.selection')::jsonb)$$, 'PT409', null, 'Stale deck versions cannot publish');
select throws_ok($$select public.admin_publish_deck(current_setting('test.deck')::uuid, 1,
  current_setting('test.selection')::jsonb - 0)$$, 'PT409', null, 'A changed card selection cannot publish');

reset role;
update public.card_revisions set reading = null where id = current_setting('test.old_revision')::uuid;
set local role authenticated;
select throws_ok($$select public.admin_publish_deck(current_setting('test.deck')::uuid, 1,
  current_setting('test.selection')::jsonb)$$, 'PT400', 'readingRequired', 'Publication revalidates Kanji reading');
reset role;
update public.card_revisions set reading = 'ねこ' where id = current_setting('test.old_revision')::uuid;
update public.media_assets set status = 'pending' where id = md5('ph025-image6')::uuid;
set local role authenticated;
select throws_ok($$select public.admin_publish_deck(current_setting('test.deck')::uuid, 1,
  current_setting('test.selection')::jsonb)$$, 'PT400', 'Image is unavailable',
  'Even an image outside the preview must be ready');
reset role;
update public.media_assets set status = 'ready' where id = md5('ph025-image6')::uuid;

set local role authenticated;
select set_config('test.reject_audit', 'yes', true);
select throws_ok($$select public.admin_publish_deck(current_setting('test.deck')::uuid, 1,
  current_setting('test.selection')::jsonb)$$, 'P0001', 'Audit denied by fixture', 'Audit failure aborts deck publication');
select is(public.admin_list_cards(current_setting('test.deck')::uuid)->>'deck_status', 'draft',
  'The deck remains a draft after audit failure');
select is(public.admin_list_cards(current_setting('test.deck')::uuid)->'rows'->0->>'has_current_revision', 'false',
  'Card promotion is rolled back with the deck');
select set_config('test.reject_audit', 'no', true);
select lives_ok($$select public.admin_publish_deck(current_setting('test.deck')::uuid, 1,
  current_setting('test.selection')::jsonb)$$, 'Admin publishes the exact snapshot with English-only answers');
select lives_ok($$select public.admin_save_card(current_setting('test.deck')::uuid, current_setting('test.card')::uuid,
  2, 'vocabulary', jsonb_build_object('front_text', '猫', 'reading', 'ねこ', 'back_text', 'Mèo',
    'front_asset_id', md5('ph025-image7')::uuid))$$, 'Edit creates a private pending revision');

reset role;
set local role anon;
select is(public.list_public_decks('025 eNgLISH')->>'total', '1', 'Catalog matches English titles case-insensitively');
select is(public.list_public_decks('PH025', p_page => 2)->'rows', '[]'::jsonb, 'Only catalog results can paginate');
select is(public.list_public_decks('PH025', p_level_id => gen_random_uuid())->>'total', '0', 'Level filter applies');
select is(public.list_public_decks('PH025', p_topic_id => gen_random_uuid())->>'total', '0', 'Topic filter applies');
select is(public.get_public_deck(current_setting('test.deck')::uuid)->'deck'->>'card_count', '6', 'Detail counts all active cards');
select results_eq($$
  select row->'content'->>'front_text'
  from jsonb_array_elements(public.get_public_deck(current_setting('test.deck')::uuid)->'preview') as cards(row)
  $$, $$values ('猫 1'::text), ('猫 2'), ('猫 3'), ('猫 4'), ('猫 5')$$, 'Preview returns the first five active cards in order');
select is(public.get_public_deck(current_setting('test.deck')::uuid)->'preview'->0->>'revision_id',
  current_setting('test.old_revision'), 'Pending edit is absent from the public preview');
select throws_ok($$select id from public.cards$$, '42501', null, 'Guests cannot read the cards table');
select throws_ok($$select id from public.card_revisions$$, '42501', null, 'Guests cannot query revisions by ID');
select throws_ok($$select public.resolve_public_image(current_setting('test.deck')::uuid, md5('ph025-image0')::uuid)$$,
  '42501', null, 'Guests cannot resolve private Storage paths');

reset role;
set local role service_role;
select is(public.resolve_public_image(current_setting('test.deck')::uuid, md5('ph025-image0')::uuid)->>'object_path',
  'ph025-image0', 'The proxy can resolve a published cover');
select is(public.resolve_public_image(current_setting('test.deck')::uuid, md5('ph025-image1')::uuid)->>'object_path',
  'ph025-image1', 'The proxy can resolve a current preview image');
select throws_ok($$select public.resolve_public_image(current_setting('test.deck')::uuid, md5('ph025-image6')::uuid)$$,
  'PT404', null, 'The sixth card image is outside the preview');
select throws_ok($$select public.resolve_public_image(current_setting('test.deck')::uuid, md5('ph025-image7')::uuid)$$,
  'PT404', null, 'The pending edit image is private');
select throws_ok($$select public.resolve_public_image(current_setting('test.empty')::uuid, md5('ph025-image0')::uuid)$$,
  'PT404', null, 'A shared cover cannot be resolved using the draft deck ID');

reset role;
insert into public.user_decks (user_id, deck_id) values
  (current_setting('test.learner')::uuid, current_setting('test.deck')::uuid);
insert into public.card_progress (user_id, card_id, deck_id, learning_generation, review_count, scheduler_version)
values (current_setting('test.learner')::uuid, current_setting('test.card')::uuid, current_setting('test.deck')::uuid, 1, 7, 'test');
insert into public.card_notes (user_id, card_id, body)
values (current_setting('test.learner')::uuid, current_setting('test.card')::uuid, 'Private note');
with session as (
  insert into public.study_sessions (user_id, deck_id, mode, direction, reading_visibility, writer_device_id)
  values (current_setting('test.learner')::uuid, current_setting('test.deck')::uuid, 'free_practice',
    'japanese_to_meaning', 'visible', gen_random_uuid())
  returning id, user_id, deck_id
)
insert into public.study_session_items (session_id, user_id, card_id, deck_id, card_revision_id, learning_generation, position)
select id, user_id, current_setting('test.card')::uuid, deck_id, current_setting('test.old_revision')::uuid, 1, 0
from session;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.learner'), true);
select is_empty($$select id from public.cards where deck_id = current_setting('test.deck')::uuid$$,
  'Learners cannot query official cards by deck directly');
select is_empty($$select id from public.card_revisions where card_id = current_setting('test.card')::uuid$$,
  'Learners cannot query official revisions by card directly');
select set_config('request.jwt.claim.sub', current_setting('test.admin'), true);
select throws_ok($$select public.admin_publish_card(current_setting('test.deck')::uuid, current_setting('test.card')::uuid, 2)$$,
  'PT409', null, 'Stale single-card confirmation is blocked');
select set_config('test.reject_audit', 'yes', true);
select throws_ok($$select public.admin_publish_card(current_setting('test.deck')::uuid, current_setting('test.card')::uuid, 3)$$,
  'P0001', 'Audit denied by fixture', 'Audit failure aborts revision approval');
select is(public.get_public_deck(current_setting('test.deck')::uuid)->'preview'->0->>'revision_id',
  current_setting('test.old_revision'), 'Old revision stays public after audit failure');
select set_config('test.reject_audit', 'no', true);
select lives_ok($$select public.admin_publish_card(current_setting('test.deck')::uuid, current_setting('test.card')::uuid, 3)$$,
  'Admin approves the pending revision');
select is(public.get_public_deck(current_setting('test.deck')::uuid)->'preview'->0->'content'->>'back_text',
  'Mèo', 'Public preview now shows the newly approved answer');
select is(public.get_public_deck(current_setting('test.deck')::uuid)->'preview'->0->>'id',
  current_setting('test.card'), 'The live card retains its identity');
select lives_ok($$select public.admin_save_card(current_setting('test.deck')::uuid, null, 2,
  'general', '{"front_text":"New card","back_text":"New answer"}')$$, 'A new card in a published deck can be saved as draft');
select is(public.get_public_deck(current_setting('test.deck')::uuid)->'deck'->>'card_count', '6', 'New draft is excluded from the count');
select lives_ok($$select public.admin_publish_card(
  current_setting('test.deck')::uuid,
  (public.admin_list_cards(current_setting('test.deck')::uuid)->'rows'->6->>'id')::uuid, 1)$$,
  'First approval publishes the new card');
select is(public.get_public_deck(current_setting('test.deck')::uuid)->'deck'->>'card_count', '7', 'Approved new card is included in the count');

reset role;
select is((select review_count from public.card_progress where card_id = current_setting('test.card')::uuid), 7,
  'Approval preserves learner progress');
select is((select body::text from public.card_notes where card_id = current_setting('test.card')::uuid), 'Private note',
  'Approval preserves learner notes');
select is((select card_revision_id::text from public.study_session_items where card_id = current_setting('test.card')::uuid),
  current_setting('test.old_revision'), 'Existing sessions keep their pinned revision');
select is((select count(*) from public.admin_audit_logs where target_id = current_setting('test.deck')::uuid
  and action = 'deck.publish'), 1::bigint, 'Successful deck publication is audited once');
select is((select count(*) from public.admin_audit_logs where target_id = current_setting('test.card')::uuid
  and action = 'card.publish'), 1::bigint, 'Successful revision approval is audited once');

set local role service_role;
select throws_ok($$select public.resolve_public_image(current_setting('test.deck')::uuid, md5('ph025-image1')::uuid)$$,
  'PT404', null, 'Historical-only image is no longer public');
select is(public.resolve_public_image(current_setting('test.deck')::uuid, md5('ph025-image7')::uuid)->>'object_path',
  'ph025-image7', 'The newly approved preview image is public');

reset role;
insert into public.decks (owner_id, kind, status, title, published_at)
select current_setting('test.admin')::uuid, 'official', 'published',
  'Publication paging ' || lpad(n::text, 2, '0'), now() + make_interval(secs => n)
from generate_series(1, 26) as series(n);
set local role anon;
select is(public.list_public_decks('Publication paging')->>'total', '26', 'Catalog returns the total across pages');
select is(jsonb_array_length(public.list_public_decks('Publication paging')->'rows'), 25, 'Catalog page size is fixed');
select is(public.list_public_decks('Publication paging')->'rows'->0->>'title', 'Publication paging 26',
  'Newest publication sorts first by default');
select is(public.list_public_decks('Publication paging', p_sort => 'title')->'rows'->0->>'title', 'Publication paging 01',
  'Title sorting uses the Vietnamese title');
select is(public.list_public_decks('Publication paging', p_page => 2)->'rows'->0->>'title', 'Publication paging 01',
  'Catalog page two contains the remaining result');

reset role;
update public.account_access set status = 'locked' where user_id = current_setting('test.admin')::uuid;
set local role authenticated;
select throws_ok($$select public.admin_publish_card(current_setting('test.deck')::uuid, current_setting('test.card')::uuid, 4)$$,
  'PT403', null, 'An existing admin token cannot publish after the account is locked');

reset role;
update public.decks set status = 'archived' where id = current_setting('test.deck')::uuid;
set local role anon;
select throws_ok($$select public.get_public_deck(current_setting('test.deck')::uuid)$$, 'PT404', null,
  'A deck that becomes unavailable returns 404');
select is(public.list_public_decks('PH025')->'rows', '[]'::jsonb, 'Unavailable decks disappear from the catalog');
reset role;

select * from finish();
rollback;
