create function public.admin_list_cards(p_deck_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  perform private.require_content_admin();

  select jsonb_build_object(
    'deck_version', d.row_version,
    'deck_status', d.status,
    'rows', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'kind', c.kind, 'status', c.status, 'row_version', c.row_version,
        'has_current_revision', c.current_revision_id is not null,
        'has_front_image', r.front_asset_id is not null, 'has_back_image', r.back_asset_id is not null,
        'content', jsonb_build_object(
          'front_text', r.front_text, 'reading', r.reading,
          'back_text', r.back_text, 'back_text_en', r.back_text_en,
          'example_text', r.example_text, 'example_reading', r.example_reading,
          'example_translation', r.example_translation, 'example_translation_en', r.example_translation_en,
          'content_note', r.content_note, 'content_note_en', r.content_note_en
        )
      ) order by c.sort_order, c.id), '[]'::jsonb)
      from public.cards c
      left join public.card_revisions r on r.card_id = c.id
        and r.id = coalesce(c.draft_revision_id, c.current_revision_id)
      where c.deck_id = d.id
    )
  ) into result
  from public.decks d where d.id = p_deck_id and d.kind = 'official';

  if result is null then
    raise sqlstate 'PT404' using message = 'Deck not found';
  end if;
  return result;
end;
$$;

create function private.lock_editable_official_deck(p_deck_id uuid)
returns public.decks
language plpgsql
set search_path = ''
as $$
declare
  deck public.decks;
begin
  -- Lock the deck before any card so saves and reorders share a lock order.
  select * into deck from public.decks
  where id = p_deck_id and kind = 'official' for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Deck not found';
  end if;
  if deck.status not in ('draft', 'published') then
    raise sqlstate 'PT400' using message = 'Deck is read-only';
  end if;
  return deck;
end;
$$;

create function public.admin_save_card(
  p_deck_id uuid, p_card_id uuid, p_expected_version bigint, p_kind public.card_kind, p_content jsonb
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_content_admin();
  deck public.decks;
  card public.cards;
  previous public.card_revisions;
  revision public.card_revisions;
  revision_id uuid;
  fields jsonb;
  field record;
  field_value text;
  front_asset uuid;
  back_asset uuid;
  revision_number integer;
begin
  if p_expected_version is null or p_expected_version < 1 or p_kind is null
    or jsonb_typeof(p_content) is distinct from 'object' then
    raise sqlstate 'PT400' using message = 'Card kind, version and content required';
  end if;

  fields := '{}'::jsonb;
  for field in
    select key, value from jsonb_each(p_content)
    where key in ('front_text', 'reading', 'back_text', 'back_text_en', 'example_text', 'example_reading',
      'example_translation', 'example_translation_en', 'content_note', 'content_note_en')
  loop
    if jsonb_typeof(field.value) not in ('string', 'null') then
      raise sqlstate 'PT400' using message = 'invalidText', detail = field.key;
    end if;
    field_value := nullif(btrim(field.value #>> '{}',
      U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'), '');
    if char_length(field_value) > (case when field.key in ('front_text', 'reading') then 500 else 2000 end) then
      raise sqlstate 'PT400' using message = 'tooLong', detail = field.key;
    end if;
    fields := fields || jsonb_build_object(field.key, field_value);
  end loop;
  revision := jsonb_populate_record(null::public.card_revisions, fields);

  deck := private.lock_editable_official_deck(p_deck_id);
  if p_card_id is null then
    if deck.row_version <> p_expected_version then
      raise sqlstate 'PT409' using message = 'Deck version conflict';
    end if;
  else
    select * into card from public.cards where id = p_card_id and deck_id = deck.id for update;
    if not found then
      raise sqlstate 'PT404' using message = 'Card not found';
    end if;
    if card.row_version <> p_expected_version then
      raise sqlstate 'PT409' using message = 'Card version conflict';
    end if;
    if card.status not in ('draft', 'active') then
      raise sqlstate 'PT400' using message = 'Card is read-only';
    end if;
    if card.current_revision_id is not null and card.kind <> p_kind then
      raise sqlstate 'PT400' using message = 'Published card kind cannot change';
    end if;
    select * into previous from public.card_revisions
    where id = coalesce(card.draft_revision_id, card.current_revision_id) and card_id = card.id;
    front_asset := previous.front_asset_id;
    back_asset := previous.back_asset_id;
  end if;

  if revision.front_text is null and (p_kind = 'vocabulary' or front_asset is null) then
    raise sqlstate 'PT400' using message = 'frontRequired', detail = 'front_text';
  end if;
  if revision.back_text is null and revision.back_text_en is null and (p_kind = 'vocabulary' or back_asset is null) then
    raise sqlstate 'PT400' using message = 'answerRequired', detail = 'back_text';
  end if;
  -- PostgreSQL regex has no Unicode Script property. These ranges mirror JavaScript Script=Han.
  if p_kind = 'vocabulary' and revision.reading is null and revision.front_text collate "C" ~
    U&'[\2E80-\2E99\2E9B-\2EF3\2F00-\2FD5\3005\3007\3021-\3029\3038-\303B\3400-\4DBF\4E00-\9FFF\F900-\FA6D\FA70-\FAD9\+016FE2-\+016FE3\+016FF0-\+016FF6\+020000-\+02A6DF\+02A700-\+02B81D\+02B820-\+02CEAD\+02CEB0-\+02EBE0\+02EBF0-\+02EE5D\+02F800-\+02FA1D\+030000-\+03134A\+031350-\+033479]' then
    raise sqlstate 'PT400' using message = 'readingRequired', detail = 'reading';
  end if;

  if p_card_id is null then
    insert into public.cards (deck_id, kind, sort_order)
    values (deck.id, p_kind, (select coalesce(max(sort_order), -1) + 1 from public.cards where deck_id = deck.id))
    returning * into card;
  end if;

  select coalesce(max(r.revision_number), 0) + 1 into revision_number
  from public.card_revisions r where r.card_id = card.id;
  insert into public.card_revisions (card_id, revision_number, front_text, reading, back_text, back_text_en,
    example_text, example_reading, example_translation, example_translation_en, content_note, content_note_en,
    front_asset_id, back_asset_id, created_by)
  values (card.id, revision_number, revision.front_text, revision.reading, revision.back_text, revision.back_text_en,
    revision.example_text, revision.example_reading, revision.example_translation, revision.example_translation_en,
    revision.content_note, revision.content_note_en, front_asset, back_asset, actor)
  returning id into revision_id;

  update public.cards set kind = p_kind, draft_revision_id = revision_id,
    row_version = row_version + (p_card_id is not null)::integer, updated_at = clock_timestamp()
  where id = card.id;
  update public.decks set updated_at = clock_timestamp(),
    row_version = row_version + (p_card_id is null)::integer
  where id = deck.id;

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, changes)
  values (actor, case when p_card_id is null then 'card.create' else 'card.update' end, 'card', card.id,
    jsonb_build_object('deck_id', deck.id, 'revision_id', revision_id, 'revision_number', revision_number));
end;
$$;

create function public.admin_move_card(
  p_deck_id uuid, p_card_id uuid, p_expected_version bigint, p_direction integer
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_content_admin();
  deck public.decks;
  neighbor_id uuid;
begin
  if p_card_id is null or p_expected_version is null or p_expected_version < 1
    or p_direction is null or p_direction not in (-1, 1) then
    raise sqlstate 'PT400' using message = 'Card, version and move direction required';
  end if;
  deck := private.lock_editable_official_deck(p_deck_id);
  if deck.row_version <> p_expected_version then
    raise sqlstate 'PT409' using message = 'Deck version conflict';
  end if;

  select case when p_direction = -1 then prev else next end into neighbor_id
  from (
    select id, lag(id) over card_order as prev, lead(id) over card_order as next
    from public.cards where deck_id = deck.id and status in ('draft', 'active')
    window card_order as (order by sort_order, id)
  ) eligible where id = p_card_id;
  if not found then
    raise sqlstate 'PT404' using message = 'Editable card not found';
  end if;
  if neighbor_id is null then
    return;
  end if;

  with positions as (
    select id, (row_number() over (order by sort_order, id) - 1)::integer as position
    from public.cards where deck_id = deck.id
  )
  update public.cards c set sort_order = target.position,
    row_version = c.row_version + 1, updated_at = clock_timestamp()
  from positions source
  join positions target on target.id = case source.id
    when p_card_id then neighbor_id when neighbor_id then p_card_id else source.id end
  where c.id = source.id and (c.sort_order <> target.position or source.id <> target.id);

  update public.decks set row_version = row_version + 1, updated_at = clock_timestamp()
  where id = deck.id;
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, changes)
  values (actor, 'card.reorder', 'card', p_card_id,
    jsonb_build_object('deck_id', deck.id, 'neighbor_id', neighbor_id, 'direction', p_direction));
end;
$$;

revoke execute on function private.lock_editable_official_deck(uuid) from public, anon, authenticated;
revoke execute on function public.admin_list_cards(uuid),
  public.admin_save_card(uuid, uuid, bigint, public.card_kind, jsonb),
  public.admin_move_card(uuid, uuid, bigint, integer) from public, anon, authenticated;
grant execute on function public.admin_list_cards(uuid),
  public.admin_save_card(uuid, uuid, bigint, public.card_kind, jsonb),
  public.admin_move_card(uuid, uuid, bigint, integer) to authenticated;
