create function private.trim_card_text(value text)
returns text
language sql immutable
set search_path = ''
as $$
  select nullif(btrim(value,
    U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'), '');
$$;

create function private.validate_card_content(
  p_kind public.card_kind, revision public.card_revisions, front_asset uuid, back_asset uuid
)
returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if private.trim_card_text(revision.front_text) is null and (p_kind = 'vocabulary' or front_asset is null) then
    raise sqlstate 'PT400' using message = 'frontRequired', detail = 'front_text';
  end if;
  if private.trim_card_text(revision.back_text) is null and private.trim_card_text(revision.back_text_en) is null and (p_kind = 'vocabulary' or back_asset is null) then
    raise sqlstate 'PT400' using message = 'answerRequired', detail = 'back_text';
  end if;
  -- PostgreSQL regex has no Unicode Script property. These ranges mirror JavaScript Script=Han.
  if p_kind = 'vocabulary' and private.trim_card_text(revision.reading) is null and revision.front_text collate "C" ~
    U&'[\2E80-\2E99\2E9B-\2EF3\2F00-\2FD5\3005\3007\3021-\3029\3038-\303B\3400-\4DBF\4E00-\9FFF\F900-\FA6D\FA70-\FAD9\+016FE2-\+016FE3\+016FF0-\+016FF6\+020000-\+02A6DF\+02A700-\+02B81D\+02B820-\+02CEAD\+02CEB0-\+02EBE0\+02EBF0-\+02EE5D\+02F800-\+02FA1D\+030000-\+03134A\+031350-\+033479]' then
    raise sqlstate 'PT400' using message = 'readingRequired', detail = 'reading';
  end if;
end;
$$;

create or replace function public.admin_list_cards(p_deck_id uuid)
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
    'cover_asset_id', d.cover_asset_id,
    'rows', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'kind', c.kind, 'status', c.status, 'row_version', c.row_version,
        'has_current_revision', c.current_revision_id is not null,
        'has_pending_revision', c.draft_revision_id is not null and c.draft_revision_id is distinct from c.current_revision_id,
        'has_front_image', r.front_asset_id is not null, 'has_back_image', r.back_asset_id is not null,
        'front_asset_id', r.front_asset_id, 'back_asset_id', r.back_asset_id,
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

create or replace function public.admin_save_card(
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
    field_value := private.trim_card_text(field.value #>> '{}');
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
  end if;

  front_asset := private.official_image_choice(p_content, 'front_asset_id', previous.front_asset_id);
  back_asset := private.official_image_choice(p_content, 'back_asset_id', previous.back_asset_id);
  perform private.lock_official_images(array[front_asset, back_asset]);

  perform private.validate_card_content(p_kind, revision, front_asset, back_asset);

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
    jsonb_build_object('deck_id', deck.id, 'revision_id', revision_id, 'revision_number', revision_number,
      'front_asset_id', front_asset, 'back_asset_id', back_asset));
end;
$$;

create function public.admin_publish_deck(
  p_deck_id uuid, p_expected_version bigint, p_cards jsonb
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_content_admin();
  deck public.decks := private.lock_editable_official_deck(p_deck_id);
  snapshot jsonb;
  promoted jsonb;
  images uuid[];
  candidate record;
begin
  if deck.status <> 'draft' or deck.row_version is distinct from p_expected_version then
    raise sqlstate 'PT409' using message = 'Deck version conflict';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'row_version', row_version)
    order by sort_order, id), '[]'::jsonb)
  into snapshot from public.cards where deck_id = deck.id and status in ('draft', 'active');
  if snapshot is distinct from p_cards then
    raise sqlstate 'PT409' using message = 'Card selection changed';
  end if;
  if snapshot = '[]'::jsonb then
    raise sqlstate 'PT400' using message = 'emptyPreview';
  end if;
  if private.trim_card_text(deck.title) is null or deck.level_id is null then
    raise sqlstate 'PT400' using message = 'invalidPublication';
  end if;

  images := array[deck.cover_asset_id];
  for candidate in
    select c.kind, r as revision
    from public.cards c
    left join public.card_revisions r on r.card_id = c.id
      and r.id = coalesce(c.draft_revision_id, c.current_revision_id)
    where c.deck_id = deck.id and c.status in ('draft', 'active')
  loop
    if (candidate.revision).id is null then
      raise sqlstate 'PT400' using message = 'invalidPublication';
    end if;
    perform private.validate_card_content(candidate.kind, candidate.revision,
      (candidate.revision).front_asset_id, (candidate.revision).back_asset_id);
    images := images || array[(candidate.revision).front_asset_id, (candidate.revision).back_asset_id];
  end loop;
  perform private.lock_official_images(images);

  with activated as (
    update public.cards
    set status = 'active', current_revision_id = coalesce(draft_revision_id, current_revision_id),
      draft_revision_id = null, row_version = row_version + 1, updated_at = clock_timestamp()
    where deck_id = deck.id and status in ('draft', 'active')
    returning id, current_revision_id
  )
  select jsonb_object_agg(id, current_revision_id) into promoted from activated;

  update public.decks
  set status = 'published', published_at = clock_timestamp(), updated_at = clock_timestamp(),
    row_version = row_version + 1
  where id = deck.id;

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, changes)
  values (actor, 'deck.publish', 'deck', deck.id,
    jsonb_build_object('status', 'published', 'row_version', deck.row_version + 1, 'revisions', promoted));
end;
$$;

create function public.admin_publish_card(p_deck_id uuid, p_card_id uuid, p_expected_version bigint)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_content_admin();
  deck public.decks := private.lock_editable_official_deck(p_deck_id);
  card public.cards;
  revision public.card_revisions;
begin
  if deck.status <> 'published' then
    raise sqlstate 'PT409' using message = 'Deck is not published';
  end if;
  select * into card from public.cards where id = p_card_id and deck_id = deck.id for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Card not found';
  end if;
  if card.row_version is distinct from p_expected_version or card.status not in ('draft', 'active')
    or card.draft_revision_id is null or card.draft_revision_id is not distinct from card.current_revision_id then
    raise sqlstate 'PT409' using message = 'Card version conflict';
  end if;
  select * into strict revision from public.card_revisions
  where id = card.draft_revision_id and card_id = card.id;

  perform private.validate_card_content(card.kind, revision, revision.front_asset_id, revision.back_asset_id);
  perform private.lock_official_images(array[revision.front_asset_id, revision.back_asset_id]);

  update public.cards
  set status = 'active', current_revision_id = revision.id, draft_revision_id = null,
    row_version = row_version + 1, updated_at = clock_timestamp()
  where id = card.id;
  update public.decks set updated_at = clock_timestamp() where id = deck.id;
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, changes)
  values (actor, 'card.publish', 'card', card.id, jsonb_build_object(
    'deck_id', deck.id, 'status', 'active', 'previous_revision_id', card.current_revision_id,
    'revision_id', revision.id, 'row_version', card.row_version + 1));
end;
$$;

create view private.public_deck_catalog as
select d.id, d.title, d.title_en, d.description, d.description_en, cover.id as cover_asset_id,
  d.level_id, l.name as level_name, d.topic_id, t.name as topic_name, t.name_en as topic_name_en,
  p.display_name as author_name, d.published_at,
  (select count(*) from public.cards c where c.deck_id = d.id and c.status = 'active') as card_count
from public.decks d
join public.profiles p on p.id = d.owner_id
left join public.levels l on l.id = d.level_id
left join public.topics t on t.id = d.topic_id
left join public.media_assets cover on cover.id = d.cover_asset_id and cover.scope = 'official'
  and cover.bucket_id = 'official-media' and cover.status = 'ready'
where d.kind = 'official' and d.status = 'published';

create function private.public_preview_cards(p_deck_id uuid)
returns setof public.cards
language sql stable
set search_path = ''
as $$
  select c.* from public.cards c
  join public.decks d on d.id = c.deck_id
  where c.deck_id = p_deck_id and d.kind = 'official' and d.status = 'published'
    and c.status = 'active' and c.current_revision_id is not null
  order by c.sort_order, c.id
  limit 5;
$$;

create function public.list_public_decks(
  p_query text default null, p_level_id uuid default null, p_topic_id uuid default null,
  p_sort text default 'newest', p_page integer default 1
)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  query text := lower(btrim(coalesce(p_query, '')));
begin
  if p_page is null or p_page < 1 or p_sort is null or p_sort not in ('newest', 'title') then
    raise sqlstate 'PT400' using message = 'Invalid page or sort';
  end if;
  return (
    with matches as not materialized (
      select * from private.public_deck_catalog d
      where (p_level_id is null or d.level_id = p_level_id)
        and (p_topic_id is null or d.topic_id = p_topic_id)
        and (query = '' or strpos(lower(d.title), query) > 0 or strpos(lower(d.title_en), query) > 0)
    ), page as (
      select * from matches d
      order by case when p_sort = 'newest' then d.published_at end desc nulls last,
        case when p_sort = 'title' then d.title end, d.id
      limit 25 offset ((p_page::bigint - 1) * 25)
    )
    select jsonb_build_object('total', (select count(*) from matches), 'rows', coalesce((
      select jsonb_agg(to_jsonb(d)
        order by case when p_sort = 'newest' then d.published_at end desc nulls last,
          case when p_sort = 'title' then d.title end, d.id) from page d
    ), '[]'::jsonb))
  );
end;
$$;

create function public.get_public_deck(p_deck_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  deck jsonb;
begin
  select to_jsonb(d) into deck from private.public_deck_catalog d where d.id = p_deck_id;
  if not found then
    raise sqlstate 'PT404' using message = 'Deck unavailable';
  end if;
  return jsonb_build_object('deck', deck, 'preview', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'kind', c.kind, 'revision_id', r.id,
      'front_asset_id', front_asset.id, 'back_asset_id', back_asset.id,
      'content', jsonb_build_object(
        'front_text', r.front_text, 'reading', r.reading,
        'back_text', r.back_text, 'back_text_en', r.back_text_en,
        'example_text', r.example_text, 'example_reading', r.example_reading,
        'example_translation', r.example_translation, 'example_translation_en', r.example_translation_en,
        'content_note', r.content_note, 'content_note_en', r.content_note_en
      )
    ) order by c.sort_order, c.id), '[]'::jsonb)
    from private.public_preview_cards(p_deck_id) c
    join public.card_revisions r on r.card_id = c.id and r.id = c.current_revision_id
    left join public.media_assets front_asset on front_asset.id = r.front_asset_id
      and front_asset.scope = 'official' and front_asset.bucket_id = 'official-media' and front_asset.status = 'ready'
    left join public.media_assets back_asset on back_asset.id = r.back_asset_id
      and back_asset.scope = 'official' and back_asset.bucket_id = 'official-media' and back_asset.status = 'ready'
  ));
end;
$$;

create function public.resolve_public_image(p_deck_id uuid, p_asset_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  asset jsonb;
begin
  select jsonb_build_object('object_path', a.object_path, 'mime_type', a.mime_type)
  into asset
  from public.media_assets a
  where a.id = p_asset_id and a.scope = 'official' and a.bucket_id = 'official-media' and a.status = 'ready'
    and (
      exists (select 1 from private.public_deck_catalog d where d.id = p_deck_id and d.cover_asset_id = a.id)
      or exists (
        select 1 from private.public_preview_cards(p_deck_id) c
        join public.card_revisions r on r.card_id = c.id and r.id = c.current_revision_id
        where a.id in (r.front_asset_id, r.back_asset_id)
      )
    );
  if asset is null then
    raise sqlstate 'PT404' using message = 'Image not found';
  end if;
  return asset;
end;
$$;

revoke all on private.public_deck_catalog from public, anon, authenticated;
revoke execute on function private.trim_card_text(text),
  private.validate_card_content(public.card_kind, public.card_revisions, uuid, uuid),
  private.public_preview_cards(uuid),
  public.admin_publish_deck(uuid, bigint, jsonb), public.admin_publish_card(uuid, uuid, bigint),
  public.list_public_decks(text, uuid, uuid, text, integer), public.get_public_deck(uuid),
  public.resolve_public_image(uuid, uuid) from public, anon, authenticated;

grant execute on function public.admin_publish_deck(uuid, bigint, jsonb),
  public.admin_publish_card(uuid, uuid, bigint) to authenticated;
grant execute on function public.list_public_decks(text, uuid, uuid, text, integer),
  public.get_public_deck(uuid) to anon, authenticated;
grant execute on function public.resolve_public_image(uuid, uuid) to service_role;
