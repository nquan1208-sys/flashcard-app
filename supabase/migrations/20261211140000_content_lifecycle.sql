create or replace function public.admin_publish_card(p_deck_id uuid, p_card_id uuid, p_expected_version bigint)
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
    or coalesce(card.draft_revision_id, card.current_revision_id) is null
    or (card.status = 'active' and (card.draft_revision_id is null
      or card.draft_revision_id is not distinct from card.current_revision_id)) then
    raise sqlstate 'PT409' using message = 'Card version conflict';
  end if;
  select * into strict revision from public.card_revisions
  where id = coalesce(card.draft_revision_id, card.current_revision_id) and card_id = card.id;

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

alter table public.cards
  drop constraint cards_live_revision_required,
  add constraint cards_live_revision_required check (status <> 'active' or current_revision_id is not null),
  add column archived_at timestamptz,
  add column withdrawn_at timestamptz;

create function private.content_withdrawal_reason(p_reason text)
returns text
language plpgsql immutable
set search_path = ''
as $$
begin
  p_reason := private.trim_card_text(p_reason);
  if p_reason is null or char_length(p_reason) > 500 then
    raise sqlstate 'PT400' using message = 'withdrawalReasonRequired';
  end if;
  return p_reason;
end;
$$;

create function public.admin_set_deck_status(
  p_deck_id uuid, p_status public.deck_status, p_expected_version bigint, p_reason text default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_content_admin();
  deck public.decks;
  changed_at timestamptz;
begin
  select * into deck from public.decks where id = p_deck_id and kind = 'official' for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Deck not found';
  end if;
  if deck.row_version is distinct from p_expected_version then
    raise sqlstate 'PT409' using message = 'Deck version conflict';
  end if;
  if p_status is null or not (
    (p_status = 'archived' and deck.status in ('draft', 'published'))
    or (p_status = 'withdrawn' and deck.status in ('published', 'archived'))
    or (p_status = 'draft' and deck.status in ('archived', 'withdrawn'))
  ) then
    raise sqlstate 'PT400' using message = 'Invalid deck status transition';
  end if;

  p_reason := case when p_status = 'withdrawn' then private.content_withdrawal_reason(p_reason) end;
  changed_at := clock_timestamp();
  update public.decks set
    status = p_status,
    published_at = case when p_status <> 'draft' then deck.published_at end,
    archived_at = case when p_status = 'archived' then changed_at end,
    withdrawn_at = case when p_status = 'withdrawn' then changed_at else deck.withdrawn_at end,
    withdrawal_reason = coalesce(p_reason, deck.withdrawal_reason),
    row_version = row_version + 1, updated_at = changed_at
  where id = deck.id;

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, reason, changes)
  values (actor, 'deck.' || case p_status when 'archived' then 'archive' when 'withdrawn' then 'withdraw' else 'restore' end,
    'deck', deck.id, p_reason, jsonb_build_object(
      'previous_status', deck.status, 'status', p_status, 'row_version', deck.row_version + 1));
end;
$$;

create function public.admin_set_card_status(
  p_deck_id uuid, p_card_id uuid, p_status public.card_status, p_expected_version bigint, p_reason text default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_content_admin();
  deck public.decks := private.lock_editable_official_deck(p_deck_id);
  card public.cards;
  changed_at timestamptz;
begin
  select * into card from public.cards where id = p_card_id and deck_id = deck.id for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Card not found';
  end if;
  if card.row_version is distinct from p_expected_version then
    raise sqlstate 'PT409' using message = 'Card version conflict';
  end if;
  if p_status is null or not (
    (p_status = 'archived' and card.status in ('draft', 'active'))
    or (p_status = 'withdrawn' and card.status in ('active', 'archived'))
    or (p_status = 'draft' and card.status in ('archived', 'withdrawn'))
  ) then
    raise sqlstate 'PT400' using message = 'Invalid card status transition';
  end if;

  p_reason := case when p_status = 'withdrawn' then private.content_withdrawal_reason(p_reason) end;
  changed_at := clock_timestamp();
  update public.cards set
    status = p_status,
    -- Only archiving a live card preserves access for already-open sessions.
    archived_at = case when p_status = 'archived' and card.status = 'active' then changed_at end,
    withdrawn_at = case when p_status = 'withdrawn' then changed_at else card.withdrawn_at end,
    row_version = row_version + 1, updated_at = changed_at
  where id = card.id;
  update public.decks set updated_at = changed_at where id = deck.id;

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, reason, changes)
  values (actor, 'card.' || case p_status when 'archived' then 'archive' when 'withdrawn' then 'withdraw' else 'restore' end,
    'card', card.id, p_reason, jsonb_build_object(
      'deck_id', deck.id, 'previous_status', card.status, 'status', p_status, 'row_version', card.row_version + 1));
end;
$$;

create function private.lock_official_deck_for_enrollment(p_deck_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.decks where id = p_deck_id and kind = 'official' and status = 'published' for share;
  if not found then
    raise sqlstate 'PT404' using message = 'Deck not found';
  end if;
end;
$$;

create function private.require_official_study_item(p_user_id uuid, p_item_id uuid)
returns public.study_session_items
language plpgsql stable
set search_path = ''
as $$
declare
  item public.study_session_items;
  opened_at timestamptz;
  deck public.decks;
  card public.cards;
begin
  if p_user_id is null then
    raise sqlstate 'PT401' using message = 'Session required';
  end if;
  if not exists (select 1 from public.account_access where user_id = p_user_id and status = 'active') then
    raise sqlstate 'PT403' using message = 'Access denied';
  end if;

  select i.* into item
  from public.study_session_items i
  join public.study_sessions s on s.id = i.session_id and s.user_id = i.user_id
  where i.id = p_item_id and i.user_id = p_user_id and s.status in ('active', 'paused')
    and (s.deck_id is null or s.deck_id = i.deck_id);
  if not found then
    raise sqlstate 'PT404' using message = 'Item not found';
  end if;
  select started_at into opened_at from public.study_sessions where id = item.session_id;
  select * into deck from public.decks where id = item.deck_id and kind = 'official';
  if not found then
    raise sqlstate 'PT404' using message = 'Item not found';
  end if;

  if deck.status not in ('published', 'archived')
    or (deck.withdrawn_at is not null and opened_at <= deck.withdrawn_at)
    or not exists (
      select 1 from public.user_decks m
      where m.user_id = p_user_id and m.deck_id = deck.id and m.status = 'active'
        and m.learning_generation = item.learning_generation
        and (deck.status = 'published' or (deck.published_at is not null and m.added_at <= deck.archived_at))
    ) then
    raise sqlstate 'PT410' using message = 'deck_unavailable';
  end if;

  select * into strict card from public.cards where id = item.card_id and deck_id = deck.id;
  if (card.withdrawn_at is not null and opened_at <= card.withdrawn_at)
    or not (card.status = 'active' or (card.status = 'archived' and card.archived_at is not null
      and opened_at < card.archived_at)) then
    raise sqlstate 'PT410' using message = 'card_unavailable';
  end if;
  return item;
end;
$$;

create function public.get_official_study_item(p_item_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  item public.study_session_items := private.require_official_study_item(auth.uid(), p_item_id);
  result jsonb;
begin
  select jsonb_build_object(
    'id', item.id, 'deck_id', item.deck_id, 'card_id', item.card_id, 'kind', c.kind, 'revision_id', r.id,
    'front_asset_id', front_asset.id, 'back_asset_id', back_asset.id,
    'content', jsonb_build_object(
      'front_text', r.front_text, 'reading', r.reading,
      'back_text', r.back_text, 'back_text_en', r.back_text_en,
      'example_text', r.example_text, 'example_reading', r.example_reading,
      'example_translation', r.example_translation, 'example_translation_en', r.example_translation_en,
      'content_note', r.content_note, 'content_note_en', r.content_note_en
    )
  ) into strict result
  from public.cards c
  join public.card_revisions r on r.card_id = c.id and r.id = item.card_revision_id
  left join public.media_assets front_asset on front_asset.id = r.front_asset_id
    and front_asset.scope = 'official' and front_asset.bucket_id = 'official-media' and front_asset.status = 'ready'
  left join public.media_assets back_asset on back_asset.id = r.back_asset_id
    and back_asset.scope = 'official' and back_asset.bucket_id = 'official-media' and back_asset.status = 'ready'
  where c.id = item.card_id;
  return result;
end;
$$;

create function public.resolve_official_study_image(p_user_id uuid, p_item_id uuid, p_asset_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  item public.study_session_items := private.require_official_study_item(p_user_id, p_item_id);
  asset jsonb;
begin
  select jsonb_build_object('object_path', a.object_path, 'mime_type', a.mime_type) into asset
  from public.card_revisions r
  join public.media_assets a on a.id in (r.front_asset_id, r.back_asset_id)
  where r.card_id = item.card_id and r.id = item.card_revision_id and a.id = p_asset_id
    and a.scope = 'official' and a.bucket_id = 'official-media' and a.status = 'ready';
  if not found then
    raise sqlstate 'PT404' using message = 'Image not found';
  end if;
  return asset;
end;
$$;

revoke execute on function private.content_withdrawal_reason(text),
  private.lock_official_deck_for_enrollment(uuid), private.require_official_study_item(uuid, uuid),
  public.admin_set_deck_status(uuid, public.deck_status, bigint, text),
  public.admin_set_card_status(uuid, uuid, public.card_status, bigint, text),
  public.get_official_study_item(uuid), public.resolve_official_study_image(uuid, uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.admin_set_deck_status(uuid, public.deck_status, bigint, text),
  public.admin_set_card_status(uuid, uuid, public.card_status, bigint, text),
  public.get_official_study_item(uuid) to authenticated;

grant execute on function public.resolve_official_study_image(uuid, uuid, uuid) to service_role;
