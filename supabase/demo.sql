-- Local fixture. Run after Auth signup and admin bootstrap.
do $$
declare
  admin_id uuid;
  learner_id uuid;
  fixture record;
  card_id_value uuid;
  revision_id_value uuid;
begin
  select u.id into strict admin_id
  from auth.users u join public.account_access a on a.user_id = u.id
  where u.email = 'admin@ph014.example.test' and a.role = 'admin' and a.status = 'active';

  select u.id into strict learner_id
  from auth.users u join public.account_access a on a.user_id = u.id
  where u.email = 'learner-a@ph014.example.test' and a.role = 'learner' and a.status = 'active';

  for fixture in select * from (values
    ('14000000-0000-4000-8000-000000000101'::uuid, admin_id, 'official'::public.deck_kind, 'published'::public.deck_status, 'Chào hỏi', 'Greetings'),
    ('14000000-0000-4000-8000-000000000102'::uuid, admin_id, 'official'::public.deck_kind, 'draft'::public.deck_status, 'Đời sống hằng ngày', 'Daily life'),
    ('14000000-0000-4000-8000-000000000103'::uuid, learner_id, 'personal'::public.deck_kind, 'active'::public.deck_status, 'Từ vựng cá nhân', null)
  ) as d(id, owner_id, kind, status, title, title_en)
  loop
    insert into public.decks (id, owner_id, kind, status, title, title_en, published_at, level_id, topic_id)
    values (fixture.id, fixture.owner_id, fixture.kind, fixture.status, fixture.title, fixture.title_en,
      case when fixture.status = 'published' then now() end,
      (select id from public.levels where code = 'N5'),
      (select id from public.topics where slug = 'greetings'))
    on conflict (id) do nothing;

    if not exists (select 1 from public.decks
      where id = fixture.id and owner_id = fixture.owner_id and kind = fixture.kind) then
      raise exception 'Unexpected owner or kind for demo deck %', fixture.id;
    end if;

    card_id_value := md5(fixture.id::text || ':card')::uuid;
    revision_id_value := md5(fixture.id::text || ':revision')::uuid;
    insert into public.cards (id, deck_id) values (card_id_value, fixture.id)
    on conflict (id) do nothing;

    if not exists (select 1 from public.cards where id = card_id_value and deck_id = fixture.id) then
      raise exception 'Unexpected deck for demo card %', card_id_value;
    end if;

    insert into public.card_revisions (id, card_id, revision_number, front_text, back_text, back_text_en, created_by)
    values (revision_id_value, card_id_value, 1, 'こんにちは', 'Xin chào', case when fixture.status = 'published' then 'Hello' end, fixture.owner_id)
    on conflict (id) do nothing;

    update public.cards set
      status = case when fixture.status = 'draft' then 'draft' else 'active' end::public.card_status,
      current_revision_id = case when fixture.status <> 'draft' then revision_id_value end,
      draft_revision_id = case when fixture.status = 'draft' then revision_id_value end
    where id = card_id_value and current_revision_id is null and draft_revision_id is null;

    if fixture.kind = 'personal' then
      insert into public.user_decks (user_id, deck_id, status) values (learner_id, fixture.id, 'active')
      on conflict do nothing;
      insert into public.card_notes (user_id, card_id, body)
      values (learner_id, card_id_value, 'Ghi chú riêng của Learner A')
      on conflict do nothing;
      insert into public.card_progress (user_id, card_id, deck_id, learning_generation, scheduler_version)
      values (learner_id, card_id_value, fixture.id, 1, 'demo')
      on conflict do nothing;
      insert into public.study_sessions (id, user_id, deck_id, mode, direction, reading_visibility, writer_device_id)
      values ('14000000-0000-4000-8000-000000000301', learner_id, fixture.id, 'new_cards', 'japanese_to_meaning', 'on_tap', '14000000-0000-4000-8000-000000000302')
      on conflict (id) do nothing;

      if not exists (select 1 from public.study_sessions
        where id = '14000000-0000-4000-8000-000000000301' and user_id = learner_id and deck_id = fixture.id) then
        raise exception 'Unexpected owner or deck for demo session';
      end if;
    end if;
  end loop;
end
$$;
