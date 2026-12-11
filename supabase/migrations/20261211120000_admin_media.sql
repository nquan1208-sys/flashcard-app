insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('official-media', 'official-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

grant select, insert, update, delete on public.media_assets to service_role;

create function private.official_image_choice(payload jsonb, field text, previous uuid)
returns uuid
language plpgsql immutable
set search_path = ''
as $$
begin
  if not (payload ? field) then
    return previous;
  end if;
  return (payload ->> field)::uuid;
exception when invalid_text_representation then
  raise sqlstate 'PT400' using message = 'Invalid image selection';
end;
$$;

create function private.lock_official_images(ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  asset_id uuid;
begin
  -- Cleanup takes an exclusive lock on the same row before checking references.
  for asset_id in select distinct id from unnest(ids) as images(id) where id is not null order by id
  loop
    perform 1 from public.media_assets
    where id = asset_id and scope = 'official' and bucket_id = 'official-media' and status = 'ready'
    for share;
    if not found then
      raise sqlstate 'PT400' using message = 'Image is unavailable';
    end if;
  end loop;
end;
$$;

drop function public.admin_create_deck(text, text, text, text, uuid, uuid);
drop function public.admin_update_deck(uuid, bigint, text, text, text, text, uuid, uuid);
drop function private.save_official_deck(uuid, bigint, text, text, text, text, uuid, uuid);

create or replace function public.admin_deck_detail(p_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  deck jsonb;
begin
  perform private.require_content_admin();
  if p_id is not null then
    select jsonb_build_object(
      'id', id, 'title', title, 'title_en', title_en, 'description', description,
      'description_en', description_en, 'status', status, 'level_id', level_id,
      'topic_id', topic_id, 'cover_asset_id', cover_asset_id, 'row_version', row_version
    ) into deck from public.decks where id = p_id and kind = 'official';
    if not found then
      raise sqlstate 'PT404' using message = 'Deck not found';
    end if;
  end if;
  return jsonb_build_object(
    'deck', deck,
    'levels', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by sort_order, id), '[]')
      from public.levels where is_active),
    'topics', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'name_en', name_en) order by sort_order, id), '[]')
      from public.topics where is_active)
  );
end;
$$;

create function private.save_official_deck(
  p_id uuid, p_expected_version bigint, p_title text, p_title_en text,
  p_description text, p_description_en text, p_level_id uuid, p_topic_id uuid, p_images jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  actor uuid := private.require_content_admin();
  saved public.decks;
  cover uuid;
begin
  p_title := regexp_replace(p_title, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  p_title_en := nullif(regexp_replace(p_title_en, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  p_description := nullif(regexp_replace(p_description, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  p_description_en := nullif(regexp_replace(p_description_en, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  if p_title is null or char_length(p_title) not between 1 and 100
    or char_length(p_title_en) > 100 or char_length(p_description) > 2000
    or char_length(p_description_en) > 2000 then
    raise sqlstate 'PT400' using message = 'Invalid deck text';
  end if;

  perform 1 from public.levels where id = p_level_id and is_active for share;
  if not found then
    raise sqlstate 'PT400' using message = 'Choose an active level';
  end if;
  if p_topic_id is not null then
    perform 1 from public.topics where id = p_topic_id and is_active for share;
    if not found then
      raise sqlstate 'PT400' using message = 'Choose an active topic';
    end if;
  end if;

  if p_id is not null then
    select * into saved
    from public.decks where id = p_id and kind = 'official' for update;
    if not found then
      raise sqlstate 'PT404' using message = 'Deck not found';
    end if;
    if saved.row_version <> p_expected_version then
      raise sqlstate 'PT409' using message = 'Deck version conflict';
    end if;
  end if;

  if jsonb_typeof(p_images) is distinct from 'object' then
    raise sqlstate 'PT400' using message = 'Invalid image selection';
  end if;
  cover := private.official_image_choice(p_images, 'cover_asset_id', saved.cover_asset_id);
  perform private.lock_official_images(array[cover]);

  if p_id is null then
    insert into public.decks (owner_id, kind, status, title, title_en, description, description_en,
      level_id, topic_id, cover_asset_id)
    values (actor, 'official', 'draft', p_title, p_title_en, p_description, p_description_en,
      p_level_id, p_topic_id, cover)
    returning * into saved;
  else
    update public.decks
    set title = p_title, title_en = p_title_en, description = p_description,
        description_en = p_description_en, level_id = p_level_id, topic_id = p_topic_id,
        cover_asset_id = cover, row_version = row_version + 1, updated_at = clock_timestamp()
    where id = p_id
    returning * into saved;
  end if;

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, changes)
  values (actor, case when p_id is null then 'deck.create' else 'deck.update' end, 'deck', saved.id,
    jsonb_build_object('previous_version', p_expected_version, 'row_version', saved.row_version, 'cover_asset_id', cover));
  return jsonb_build_object('id', saved.id, 'row_version', saved.row_version);
end;
$$;

create function public.admin_create_deck(
  p_title text, p_title_en text, p_description text, p_description_en text, p_level_id uuid, p_topic_id uuid, p_images jsonb default '{}'::jsonb
)
returns jsonb
language sql security definer
set search_path = ''
as $$
  select private.save_official_deck(null, null, p_title, p_title_en, p_description, p_description_en, p_level_id, p_topic_id, p_images);
$$;

create function public.admin_update_deck(
  p_id uuid, p_expected_version bigint, p_title text, p_title_en text,
  p_description text, p_description_en text, p_level_id uuid, p_topic_id uuid, p_images jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.require_content_admin();
  if p_id is null or p_expected_version is null or p_expected_version < 1 then
    raise sqlstate 'PT400' using message = 'Deck ID and version required';
  end if;
  return private.save_official_deck(p_id, p_expected_version, p_title, p_title_en,
    p_description, p_description_en, p_level_id, p_topic_id, p_images);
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
    'rows', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'kind', c.kind, 'status', c.status, 'row_version', c.row_version,
        'has_current_revision', c.current_revision_id is not null,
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
  end if;

  front_asset := private.official_image_choice(p_content, 'front_asset_id', previous.front_asset_id);
  back_asset := private.official_image_choice(p_content, 'back_asset_id', previous.back_asset_id);
  perform private.lock_official_images(array[front_asset, back_asset]);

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
    jsonb_build_object('deck_id', deck.id, 'revision_id', revision_id, 'revision_number', revision_number,
      'front_asset_id', front_asset, 'back_asset_id', back_asset));
end;
$$;

create function public.admin_read_image(p_asset_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  asset jsonb;
begin
  perform private.require_content_admin();
  select jsonb_build_object('object_path', a.object_path, 'mime_type', a.mime_type)
  into asset
  from public.media_assets a
  where a.id = p_asset_id and a.scope = 'official' and a.bucket_id = 'official-media' and a.status = 'ready'
    and (
      exists (select 1 from public.decks d where d.cover_asset_id = a.id and d.kind = 'official')
      or exists (
        select 1
        from public.card_revisions r
        join public.cards c on c.id = r.card_id and r.id in (c.draft_revision_id, c.current_revision_id)
        join public.decks d on d.id = c.deck_id and d.kind = 'official'
        where r.front_asset_id = a.id or r.back_asset_id = a.id
      )
    );
  if asset is null then
    raise sqlstate 'PT404' using message = 'Image not found';
  end if;
  return asset;
end;
$$;

create function private.image_is_referenced(asset_id uuid)
returns boolean
language sql stable
set search_path = ''
as $$
  select exists (select 1 from public.decks where cover_asset_id = asset_id)
    or exists (select 1 from public.profiles where avatar_asset_id = asset_id)
    or exists (select 1 from public.card_revisions where front_asset_id = asset_id or back_asset_id = asset_id);
$$;

create function public.claim_official_image_cleanup()
returns table (id uuid, object_path text)
language plpgsql security definer
set search_path = ''
as $$
declare
  candidate public.media_assets;
begin
  for candidate in
    select a.* from public.media_assets a
    where a.scope = 'official' and a.bucket_id = 'official-media'
      and (a.status = 'pending_delete' or a.created_at <= now() - interval '24 hours')
      and not private.image_is_referenced(a.id)
    order by a.created_at, a.id limit 100 for update skip locked
  loop
    -- Recheck after locking with a fresh snapshot, including attachments that just committed.
    if not private.image_is_referenced(candidate.id) then
      update public.media_assets a set status = 'pending_delete' where a.id = candidate.id;
      id := candidate.id;
      object_path := candidate.object_path;
      return next;
    end if;
  end loop;
end;
$$;

create function public.finish_official_image_cleanup(p_asset_id uuid)
returns boolean
language sql security definer
set search_path = ''
as $$
  with removed as (
    delete from public.media_assets a
    where a.id = p_asset_id and a.scope = 'official' and a.bucket_id = 'official-media'
      and a.status = 'pending_delete' and not private.image_is_referenced(a.id)
      and not exists (
        select 1 from storage.objects o where o.bucket_id = a.bucket_id and o.name = a.object_path
      )
    returning a.id
  )
  select exists (select 1 from removed)
    or not exists (select 1 from public.media_assets where id = p_asset_id);
$$;

revoke execute on function private.official_image_choice(jsonb, text, uuid),
  private.lock_official_images(uuid[]),
  private.save_official_deck(uuid, bigint, text, text, text, text, uuid, uuid, jsonb),
  private.image_is_referenced(uuid)
from public, anon, authenticated;

revoke execute on function public.admin_create_deck(text, text, text, text, uuid, uuid, jsonb),
  public.admin_update_deck(uuid, bigint, text, text, text, text, uuid, uuid, jsonb),
  public.admin_read_image(uuid),
  public.claim_official_image_cleanup(),
  public.finish_official_image_cleanup(uuid)
from public, anon, authenticated;

grant execute on function public.admin_create_deck(text, text, text, text, uuid, uuid, jsonb),
  public.admin_update_deck(uuid, bigint, text, text, text, text, uuid, uuid, jsonb),
  public.admin_read_image(uuid)
to authenticated;

grant execute on function public.claim_official_image_cleanup(),
  public.finish_official_image_cleanup(uuid)
to service_role;
