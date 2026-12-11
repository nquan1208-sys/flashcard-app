begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  (md5('lifecycle-admin')::uuid, 'lifecycle-admin@example.test'),
  (md5('lifecycle-member')::uuid, 'lifecycle-member@example.test'),
  (md5('lifecycle-other')::uuid, 'lifecycle-other@example.test');
update public.account_access set role = 'admin' where user_id = md5('lifecycle-admin')::uuid;

insert into public.decks (id, owner_id, kind, status, title, level_id, published_at)
select md5('lifecycle-deck')::uuid, md5('lifecycle-admin')::uuid, 'official', 'published', 'Lifecycle fixture',
  (select id from public.levels where is_active order by id limit 1), now() - interval '1 day';
insert into public.cards (id, deck_id, sort_order)
select md5('lifecycle-card' || n)::uuid, md5('lifecycle-deck')::uuid, n from generate_series(1, 3) n;
insert into public.media_assets (id, scope, bucket_id, object_path, mime_type, size_bytes, status)
values (md5('lifecycle-image')::uuid, 'official', 'official-media', 'lifecycle-image', 'image/png', 1, 'ready');
insert into public.card_revisions (id, card_id, revision_number, front_text, back_text, front_asset_id)
select md5('lifecycle-revision' || n)::uuid, md5('lifecycle-card' || n)::uuid, 1, 'ねこ', 'Mèo',
  md5('lifecycle-image')::uuid from generate_series(1, 3) n;
update public.cards c set status = 'active', current_revision_id = r.id
from public.card_revisions r where r.card_id = c.id
  and c.id in (md5('lifecycle-card1')::uuid, md5('lifecycle-card2')::uuid);
update public.cards set draft_revision_id = md5('lifecycle-revision3')::uuid where id = md5('lifecycle-card3')::uuid;

insert into public.user_decks (user_id, deck_id)
values (md5('lifecycle-member')::uuid, md5('lifecycle-deck')::uuid);
insert into public.card_notes (user_id, card_id, body)
values (md5('lifecycle-member')::uuid, md5('lifecycle-card1')::uuid, 'Preserved');
insert into public.card_progress (user_id, card_id, deck_id, learning_generation, scheduler_version)
values (md5('lifecycle-member')::uuid, md5('lifecycle-card1')::uuid, md5('lifecycle-deck')::uuid, 1, 'test');

create function pg_temp.study_session(label text, started timestamptz)
returns void language sql as $$
  insert into public.study_sessions (id, user_id, deck_id, mode, direction, reading_visibility, writer_device_id, started_at)
  values (md5(label)::uuid, md5('lifecycle-member')::uuid, md5('lifecycle-deck')::uuid, 'free_practice',
    'japanese_to_meaning', 'visible', gen_random_uuid(), started);
  insert into public.study_session_items (id, session_id, user_id, card_id, deck_id, card_revision_id,
    learning_generation, position)
  select md5(label || n)::uuid, md5(label)::uuid, md5('lifecycle-member')::uuid, md5('lifecycle-card' || n)::uuid,
    md5('lifecycle-deck')::uuid, md5('lifecycle-revision' || n)::uuid, 1, n
  from generate_series(1, 2) n;
$$;
select pg_temp.study_session('lifecycle-old', now());
select lives_ok($$select private.lock_official_deck_for_enrollment(md5('lifecycle-deck')::uuid)$$,
  'Published deck accepts enrollment');

create function pg_temp.reject_lifecycle_audit() returns trigger language plpgsql as $$
begin
  if current_setting('test.reject_lifecycle', true) = 'yes' then
    raise exception 'Lifecycle audit blocked';
  end if;
  return new;
end;
$$;
create trigger reject_lifecycle_audit before insert on public.admin_audit_logs
for each row execute function pg_temp.reject_lifecycle_audit();

set local role anon;
select throws_ok($$select public.get_official_study_item(md5('lifecycle-old1')::uuid)$$, '42501', null,
  'Guests cannot read study items');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', md5('lifecycle-other')::uuid::text, true);
select throws_ok($$select public.get_official_study_item(md5('lifecycle-old1')::uuid)$$, 'PT404', null,
  'Another learner does not own the item');
select throws_ok($$select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'archived', 1)$$, 'PT403', null,
  'Learner cannot archive a deck');

select set_config('request.jwt.claim.sub', md5('lifecycle-admin')::uuid::text, true);
select throws_ok($$select public.admin_set_card_status(md5('lifecycle-deck')::uuid, md5('lifecycle-card1')::uuid,
  'withdrawn', 1, E'  \t\n')$$, 'PT400', 'withdrawalReasonRequired', 'Withdrawal requires a nonblank reason');
select throws_ok($$select public.admin_set_card_status(md5('lifecycle-deck')::uuid, md5('lifecycle-card1')::uuid,
  'withdrawn', 1, repeat('a', 501))$$, 'PT400', 'withdrawalReasonRequired', 'Withdrawal limits reason length');
select lives_ok($$select public.admin_set_card_status(md5('lifecycle-deck')::uuid, md5('lifecycle-card3')::uuid,
  'archived', 1)$$, 'Archive never-approved draft without promoting a revision');
select lives_ok($$select public.admin_set_card_status(md5('lifecycle-deck')::uuid, md5('lifecycle-card2')::uuid,
  'archived', 1)$$, 'Archive an active card');
select is(public.get_public_deck(md5('lifecycle-deck')::uuid)->'deck'->>'card_count', '1',
  'Public counts exclude individually archived cards');
select set_config('test.reject_lifecycle', 'yes', true);
select throws_ok($$select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'archived', 1)$$,
  'P0001', 'Lifecycle audit blocked', 'An audit failure prevents the transition');
select is(public.admin_list_cards(md5('lifecycle-deck')::uuid)->>'deck_version', '1',
  'Audit rollback preserves the version');
select is(public.admin_list_cards(md5('lifecycle-deck')::uuid)->>'deck_status', 'published',
  'Audit rollback preserves status');
select set_config('test.reject_lifecycle', 'no', true);
select lives_ok($$select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'archived', 1)$$,
  'Admin can archive a published deck');
select throws_ok($$select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'withdrawn', 1, 'Reason')$$,
  'PT409', null, 'Stale deck version is rejected');
select throws_ok($$select public.get_public_deck(md5('lifecycle-deck')::uuid)$$,
  'PT404', null, 'Archived deck leaves public detail');

reset role;
select throws_ok($$select private.lock_official_deck_for_enrollment(md5('lifecycle-deck')::uuid)$$, 'PT404', null,
  'Archived deck denies enrollment');
select pg_temp.study_session('lifecycle-archived', clock_timestamp());
set local role authenticated;
select set_config('request.jwt.claim.sub', md5('lifecycle-member')::uuid::text, true);
select is(public.get_official_study_item(md5('lifecycle-archived1')::uuid)->>'revision_id',
  md5('lifecycle-revision1')::uuid::text, 'Existing member studies active cards in an archived deck');
select lives_ok($$select public.get_official_study_item(md5('lifecycle-old2')::uuid)$$,
  'Previously pinned archived card remains readable in an old session');
select throws_ok($$select public.get_official_study_item(md5('lifecycle-archived2')::uuid)$$,
  'PT410', 'card_unavailable', 'A new session cannot get an archived card even if erroneously queued');
select throws_ok($$select public.resolve_official_study_image(md5('lifecycle-member')::uuid,
  md5('lifecycle-old1')::uuid, md5('lifecycle-image')::uuid)$$, '42501', null, 'Storage resolver is service-only');

select set_config('request.jwt.claim.sub', md5('lifecycle-admin')::uuid::text, true);
select lives_ok($$select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'withdrawn', 2, '  Safety  ')$$,
  'Admin withdraws an archived deck');
select set_config('request.jwt.claim.sub', md5('lifecycle-member')::uuid::text, true);
select throws_ok($$select public.get_official_study_item(md5('lifecycle-old1')::uuid)$$,
  'PT410', 'deck_unavailable', 'Deck withdrawal blocks a pinned item');

reset role;
set local role service_role;
select throws_ok($$select public.resolve_official_study_image(md5('lifecycle-member')::uuid,
  md5('lifecycle-old1')::uuid, md5('lifecycle-image')::uuid)$$, 'PT410', 'deck_unavailable',
  'Deck withdrawal blocks the pinned image resolver');
reset role;
select is((select reason from public.admin_audit_logs where action = 'deck.withdraw'
  and target_id = md5('lifecycle-deck')::uuid), 'Safety', 'Audit holds the trimmed reason');

set local role authenticated;
select set_config('request.jwt.claim.sub', md5('lifecycle-admin')::uuid::text, true);
select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'draft', 3);
select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'archived', 4);
select set_config('request.jwt.claim.sub', md5('lifecycle-member')::uuid::text, true);
select throws_ok($$select public.get_official_study_item(md5('lifecycle-old1')::uuid)$$,
  'PT410', 'deck_unavailable', 'Restore followed by archive cannot bypass approval');
select set_config('request.jwt.claim.sub', md5('lifecycle-admin')::uuid::text, true);
select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'draft', 5);
select public.admin_publish_deck(md5('lifecycle-deck')::uuid, 6,
  jsonb_build_array(jsonb_build_object('id', md5('lifecycle-card1')::uuid, 'row_version', 1)));
select is(public.get_public_deck(md5('lifecycle-deck')::uuid)->'deck'->>'card_count', '1',
  'Republishing the deck leaves individually archived cards archived');
select set_config('request.jwt.claim.sub', md5('lifecycle-member')::uuid::text, true);
select throws_ok($$select public.get_official_study_item(md5('lifecycle-old1')::uuid)$$,
  'PT410', 'deck_unavailable', 'Republishing preserves the old-session deck cutoff');

reset role;
select pg_temp.study_session('lifecycle-new', clock_timestamp());
set local role authenticated;
select lives_ok($$select public.get_official_study_item(md5('lifecycle-new1')::uuid)$$,
  'New session gets approved content after republication');
select set_config('request.jwt.claim.sub', md5('lifecycle-admin')::uuid::text, true);
select public.admin_set_card_status(md5('lifecycle-deck')::uuid, md5('lifecycle-card1')::uuid, 'withdrawn', 2, 'Card reason');
select public.admin_set_card_status(md5('lifecycle-deck')::uuid, md5('lifecycle-card1')::uuid, 'draft', 3);
select lives_ok($$select public.admin_publish_card(md5('lifecycle-deck')::uuid, md5('lifecycle-card1')::uuid, 4)$$,
  'Admin explicitly approves the restored card without requiring a no-op edit');
select set_config('request.jwt.claim.sub', md5('lifecycle-member')::uuid::text, true);
select throws_ok($$select public.get_official_study_item(md5('lifecycle-new1')::uuid)$$,
  'PT410', 'card_unavailable', 'Republishing preserves the old-session card cutoff');

reset role;
select pg_temp.study_session('lifecycle-after-card', clock_timestamp());
set local role service_role;
select is(public.resolve_official_study_image(md5('lifecycle-member')::uuid, md5('lifecycle-after-card1')::uuid,
  md5('lifecycle-image')::uuid)->>'object_path', 'lifecycle-image', 'New session can fetch its approved image');
select throws_ok($$select public.resolve_official_study_image(md5('lifecycle-member')::uuid,
  md5('lifecycle-after-card1')::uuid, md5('unrelated-asset')::uuid)$$, 'PT404', null,
  'Image resolver refuses an asset outside the pinned revision');
reset role;
update public.user_decks set learning_generation = 2 where user_id = md5('lifecycle-member')::uuid;
set local role authenticated;
select throws_ok($$select public.get_official_study_item(md5('lifecycle-after-card1')::uuid)$$,
  'PT410', 'deck_unavailable', 'A previous learning generation gives no content access');
reset role;
update public.account_access set status = 'locked' where user_id in (md5('lifecycle-admin')::uuid, md5('lifecycle-member')::uuid);
set local role authenticated;
select throws_ok($$select public.get_official_study_item(md5('lifecycle-after-card1')::uuid)$$,
  'PT403', null, 'Locked account is denied despite its existing token');
select set_config('request.jwt.claim.sub', md5('lifecycle-admin')::uuid::text, true);
select throws_ok($$select public.admin_set_deck_status(md5('lifecycle-deck')::uuid, 'archived', 7)$$,
  'PT403', null, 'Locked admin is denied despite its existing token');
reset role;
select is((select body from public.card_notes where user_id = md5('lifecycle-member')::uuid), 'Preserved',
  'Notes survive state changes');
select is((select learning_generation from public.card_progress where user_id = md5('lifecycle-member')::uuid), 1,
  'Progress survives state changes');
select is((select card_revision_id from public.study_session_items where id = md5('lifecycle-old1')::uuid),
  md5('lifecycle-revision1')::uuid, 'History retains the original pinned revision');
select is((select current_revision_id from public.cards where id = md5('lifecycle-card3')::uuid), null::uuid,
  'Archiving the draft never promotes its revision');
select * from finish();
rollback;
