begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

select ok(not exists (
  select 1 from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.account_access a on a.user_id = u.id
  where p.id is null or a.user_id is null
), 'Existing accounts have both rows');

insert into auth.users (id, email, raw_user_meta_data) values
  ('14e3ae68-1161-420e-ad20-11a68db85c37', 'pgtap-a@example.com',
   '{"role":"admin","status":"locked","display_name":"ignored"}'),
  ('eb56f7b2-8451-4a62-98ec-5adfc4622df0', 'pgtap-b@example.com', '{}');

set local role anon;
select throws_ok('select id from public.profiles', '42501', null, 'Guests cannot read profiles');
select throws_ok('select user_id from public.account_access', '42501', null, 'Guests cannot read access');

set local role authenticated;
set local request.jwt.claim.sub = '14e3ae68-1161-420e-ad20-11a68db85c37';

select results_eq(
  'select id, display_name, timezone, locale, default_direction::text,
    default_reading_visibility::text, new_cards_per_session::int,
    review_cards_per_session::int, shuffle_cards, row_version from public.profiles',
  $$values ('14e3ae68-1161-420e-ad20-11a68db85c37'::uuid, 'Người học'::varchar,
    'Asia/Ho_Chi_Minh'::varchar, 'vi'::varchar, 'japanese_to_vietnamese'::text,
    'on_tap'::text, 10, 30, false, 1::bigint)$$,
  'Only the caller profile is visible and has the expected defaults'
);
select results_eq(
  'select user_id, role::text, status::text from public.account_access',
  $$values ('14e3ae68-1161-420e-ad20-11a68db85c37'::uuid, 'learner'::text, 'active'::text)$$,
  'Only the caller access row is visible and signup metadata cannot set permissions'
);
select throws_ok($$update public.account_access set role = 'admin'$$,
  '42501', null, 'Clients cannot change access');
select throws_ok($$update public.profiles set display_name = 'Changed'$$,
  '42501', null, 'Clients cannot change profiles');
select ok(not has_table_privilege('authenticated', 'public.profiles', 'INSERT,DELETE')
  and not has_table_privilege('authenticated', 'public.account_access', 'INSERT,DELETE'),
  'Clients cannot insert or delete account rows');
reset role;
select ok(not has_function_privilege('authenticated', 'private.initialize_account()', 'EXECUTE'),
  'Clients cannot invoke the trigger function');

update public.account_access set status = 'locked'
where user_id = '14e3ae68-1161-420e-ad20-11a68db85c37';
set local role authenticated;
select is_empty('select id from public.profiles', 'Locked accounts cannot read profiles');
select is_empty('select user_id from public.account_access', 'Locked accounts cannot read access');

reset role;
update public.account_access set status = 'deleting'
where user_id = '14e3ae68-1161-420e-ad20-11a68db85c37';
set local role authenticated;
select is_empty('select id from public.profiles', 'Deleting accounts cannot read profiles');
select is_empty('select user_id from public.account_access', 'Deleting accounts cannot read access');

select * from finish();
rollback;
