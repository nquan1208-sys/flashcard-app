begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('23000000-0000-4000-8000-000000000001', 'ph023-admin-a@example.test'),
  ('23000000-0000-4000-8000-000000000002', 'ph023-admin-b@example.test'),
  ('23000000-0000-4000-8000-000000000003', 'ph023-learner@example.test');
update public.account_access set role = 'admin'
where user_id in ('23000000-0000-4000-8000-000000000001', '23000000-0000-4000-8000-000000000002');

insert into public.decks (id, owner_id, kind, status, title) values
  ('23000000-0000-4000-8000-000000000011', '23000000-0000-4000-8000-000000000001', 'official', 'published', 'PH023 published'),
  ('23000000-0000-4000-8000-000000000012', '23000000-0000-4000-8000-000000000001', 'personal', 'active', 'PH023 personal'),
  ('23000000-0000-4000-8000-000000000013', '23000000-0000-4000-8000-000000000001', 'official', 'archived', 'PH023 archived'),
  ('23000000-0000-4000-8000-000000000014', '23000000-0000-4000-8000-000000000001', 'official', 'draft', 'PH023 empty');

insert into public.cards (id, deck_id, kind) values
  ('23000000-0000-4000-8000-000000000021', '23000000-0000-4000-8000-000000000011', 'vocabulary'),
  ('23000000-0000-4000-8000-000000000022', '23000000-0000-4000-8000-000000000011', 'general');
insert into public.media_assets (id, scope, bucket_id, object_path, mime_type, size_bytes, status)
values ('23000000-0000-4000-8000-000000000041', 'official', 'official-media', 'card.png', 'image/png', 1, 'ready');
insert into public.card_revisions (id, card_id, revision_number, front_text, back_text, front_asset_id) values
  ('23000000-0000-4000-8000-000000000031', '23000000-0000-4000-8000-000000000021', 1, 'こんにちは', 'Xin chào',
    '23000000-0000-4000-8000-000000000041'),
  ('23000000-0000-4000-8000-000000000032', '23000000-0000-4000-8000-000000000022', 1, 'Q', 'A', null);
update public.cards set status = 'active', current_revision_id = '23000000-0000-4000-8000-000000000031'
where id = '23000000-0000-4000-8000-000000000021';
update public.cards set draft_revision_id = '23000000-0000-4000-8000-000000000032'
where id = '23000000-0000-4000-8000-000000000022';

set local role anon;
select throws_ok($$select public.admin_list_cards('23000000-0000-4000-8000-000000000011')$$,
  '42501', null, 'Guests cannot execute admin preview');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '23000000-0000-4000-8000-000000000003', true);
select throws_ok($$select public.admin_list_cards('23000000-0000-4000-8000-000000000011')$$,
  'PT403', null, 'Learners cannot preview admin drafts');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 1, 'general', '{}')$$,
  'PT403', null, 'Learners cannot save cards');
select is((select count(*) from public.card_revisions where card_id = '23000000-0000-4000-8000-000000000022'),
  0::bigint, 'Learners cannot read the official draft directly');

select set_config('request.jwt.claim.sub', '23000000-0000-4000-8000-000000000001', true);
select throws_ok($$select public.admin_list_cards('23000000-0000-4000-8000-000000000012')$$,
  'PT404', null, 'Admin preview excludes personal decks');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000012', null, 1, 'general', '{}')$$,
  'PT404', null, 'Admin save excludes personal decks');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000013', null, 1, 'general', '{}')$$,
  'PT400', 'Deck is read-only', 'Archived decks are read-only');
select is(public.admin_list_cards('23000000-0000-4000-8000-000000000014')->'rows', '[]'::jsonb, 'Empty decks have an empty list');
select is(public.admin_list_cards('23000000-0000-4000-8000-000000000011') #>> '{rows,0,content,back_text}',
  'Xin chào', 'Ties break by ID and preview falls back to the current revision');

select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 1,
  'vocabulary', '{"front_text":"学校","reading":" \t\n","back_text_en":"School"}')$$,
  'PT400', 'readingRequired', 'BMP Kanji requires a nonblank reading');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 1,
  'vocabulary', '{"front_text":"𠮷","back_text":"Cát"}')$$, 'PT400', 'readingRequired', 'Supplementary Kanji requires a reading');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 1,
  'general', '{"front_text":"Q","back_text":" \u00a0 "}')$$, 'PT400', 'answerRequired', 'Blank answers are rejected');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 1,
  'general', jsonb_build_object('front_text', repeat('字', 501), 'back_text', 'A'))$$,
  'PT400', 'tooLong', 'Overlong text is rejected before inserting');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 1,
  'general', '{"front_text":"Q","back_text_en":42}')$$, 'PT400', 'invalidText', 'Non-text answers are rejected');

select lives_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 1,
  'vocabulary', '{"front_text":"  ありがとう ", "back_text_en":" Thanks ", "example_translation_en":"Thank you.", "content_note":"Ghi chú"}')$$,
  'Kana-only vocabulary can be saved with an English answer');
select is(public.admin_list_cards('23000000-0000-4000-8000-000000000011') #>> '{rows,2,content,back_text_en}',
  'Thanks', 'New text is trimmed and the card is appended');
select set_config('test.new_card',
  public.admin_list_cards('23000000-0000-4000-8000-000000000011') #>> '{rows,2,id}', true);
select ok((select status = 'draft' and draft_revision_id is not null and current_revision_id is null and row_version = 1
  from public.cards where id = current_setting('test.new_card')::uuid), 'New card in a published deck starts as a draft');

select set_config('request.jwt.claim.sub', '23000000-0000-4000-8000-000000000002', true);
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 1,
  'general', '{"front_text":"Retry","back_text":"Answer"}')$$, 'PT409', null, 'Stale create cannot duplicate a card');
select lives_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000021', 1, 'vocabulary',
  '{"front_text":"こんにちは","back_text":"Chào bạn","example_text":"こんにちは。","example_reading":"こんにちは。","example_translation":"Chào bạn.","content_note_en":"Greeting"}')$$,
  'Another admin creates a draft revision of an active card');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000021', 2, 'general', '{"front_text":"Q","back_text":"A"}')$$,
  'PT400', null, 'A card with a current revision retains its type');
select is(public.admin_list_cards('23000000-0000-4000-8000-000000000011') #>> '{rows,0,content,back_text}',
  'Chào bạn', 'Admin preview prefers the saved draft');
select ok((select c.status = 'active' and c.row_version = 2 and c.current_revision_id = old.id
  and old.back_text = 'Xin chào' and draft.revision_number = 2 and draft.front_asset_id = old.front_asset_id
  from public.cards c join public.card_revisions old on old.id = c.current_revision_id
  join public.card_revisions draft on draft.id = c.draft_revision_id
  where c.id = '23000000-0000-4000-8000-000000000021'), 'The public pointer, previous text, and asset carry through a save');

select set_config('request.jwt.claim.sub', '23000000-0000-4000-8000-000000000001', true);
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000021', 1, 'vocabulary', '{"front_text":"こんにちは","back_text":"Stale"}')$$,
  'PT409', null, 'Stale card updates are rejected');
select lives_ok($$select public.admin_move_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000022', 2, -1)$$, 'Move swaps two formerly tied cards');
select results_eq($$select sort_order, id::text from public.cards
  where deck_id = '23000000-0000-4000-8000-000000000011' order by sort_order$$,
  $$values (0, '23000000-0000-4000-8000-000000000022'::text), (1, '23000000-0000-4000-8000-000000000021'::text),
    (2, current_setting('test.new_card'))$$, 'Legacy ties are normalized into a consistent order');
select throws_ok($$select public.admin_move_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000021', 2, 1)$$, 'PT409', null, 'Reorder rejects a stale deck version');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000022', 1, 'general', '{"front_text":"Q","back_text":"A"}')$$,
  'PT409', null, 'Reorder advances the moved cards’ versions even if a stored sort value stays the same');

reset role;
select results_eq($$select action::text from public.admin_audit_logs
  where changes->>'deck_id' = '23000000-0000-4000-8000-000000000011' order by id$$,
  $$values ('card.create'::text), ('card.update'::text), ('card.reorder'::text)$$, 'Only successful changes are audited');

create function pg_temp.fail_card_audit() returns trigger language plpgsql as $$
begin
  raise sqlstate 'PT500' using message = 'Audit failure';
end;
$$;
create trigger test_fail_card_audit before insert on public.admin_audit_logs
  for each row execute function pg_temp.fail_card_audit();
set local role authenticated;
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000021', 3, 'vocabulary', '{"front_text":"こんにちは","back_text":"Rollback"}')$$,
  'PT500', 'Audit failure', 'Audit failure rolls back an edit');
select is((select count(*) from public.card_revisions where card_id = '23000000-0000-4000-8000-000000000021'),
  2::bigint, 'Failed audit leaves no new revision');
select throws_ok($$select public.admin_save_card('23000000-0000-4000-8000-000000000011', null, 3,
  'general', '{"front_text":"Rollback","back_text":"Rollback"}')$$, 'PT500', 'Audit failure', 'Audit failure rolls back a new card');
select is(jsonb_array_length(public.admin_list_cards('23000000-0000-4000-8000-000000000011')->'rows'), 3,
  'The failed create leaves no card');
select throws_ok($$select public.admin_move_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000021', 3, -1)$$, 'PT500', 'Audit failure', 'Audit failure rolls back a move');
select is(public.admin_list_cards('23000000-0000-4000-8000-000000000011') #>> '{rows,0,id}',
  '23000000-0000-4000-8000-000000000022', 'The failed move leaves the prior order');
select is(public.admin_list_cards('23000000-0000-4000-8000-000000000011')->>'deck_version', '3',
  'Neither failed create nor failed move advanced the deck version');
reset role;

update public.account_access set role = 'learner' where user_id = '23000000-0000-4000-8000-000000000001';
set local role authenticated;
select throws_ok($$select public.admin_list_cards('23000000-0000-4000-8000-000000000011')$$,
  'PT403', null, 'The same JWT identity loses preview access after demotion');
select throws_ok($$select public.admin_move_card('23000000-0000-4000-8000-000000000011',
  '23000000-0000-4000-8000-000000000021', 3, -1)$$, 'PT403', null, 'The same JWT identity loses reorder access');
select * from finish();
rollback;
