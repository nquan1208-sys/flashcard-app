create function private.require_content_admin()
returns uuid
language plpgsql stable
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    raise sqlstate 'PT401' using message = 'Session required';
  end if;
  if not exists (
    select 1 from public.account_access
    where user_id = actor and role = 'admin' and status = 'active'
  ) then
    raise sqlstate 'PT403' using message = 'Active admin required';
  end if;
  return actor;
end;
$$;

create view private.official_deck_summaries as
select d.id, d.title, d.title_en, d.status, d.updated_at, d.level_id, d.topic_id,
       l.name as level_name, t.name as topic_name, t.name_en as topic_name_en
from public.decks d
left join public.levels l on l.id = d.level_id
left join public.topics t on t.id = d.topic_id
where d.kind = 'official';

create function public.admin_deck_overview()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform private.require_content_admin();
  return (
    select jsonb_build_object(
      'official_count', count(*),
      'draft_count', count(*) filter (where status = 'draft'),
      'published_count', count(*) filter (where status = 'published'),
      'card_count', (select count(*) from public.cards c join public.decks d on d.id = c.deck_id where d.kind = 'official'),
      'recent', (
        select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('card_count', (
          select count(*) from public.cards where deck_id = r.id
        )) order by r.updated_at desc, r.id), '[]'::jsonb)
        from (select * from private.official_deck_summaries order by updated_at desc, id limit 4) r
      )
    ) from private.official_deck_summaries
  );
end;
$$;

create function public.admin_list_decks(
  p_query text, p_status public.deck_status, p_level_id uuid, p_topic_id uuid, p_page integer
)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  needle text := lower(btrim(coalesce(p_query, '')));
begin
  perform private.require_content_admin();
  if p_page is null or p_page < 1 then
    raise sqlstate 'PT400' using message = 'Invalid page';
  end if;
  return (
    with matches as (
      select * from private.official_deck_summaries d
      where (p_status is null or d.status = p_status)
        and (p_level_id is null or d.level_id = p_level_id)
        and (p_topic_id is null or d.topic_id = p_topic_id)
        and (needle = '' or strpos(lower(d.title), needle) > 0
          or strpos(lower(d.title_en), needle) > 0 or strpos(lower(d.topic_name), needle) > 0
          or strpos(lower(d.topic_name_en), needle) > 0)
    ), page_rows as (
      select * from matches order by updated_at desc, id limit 25 offset ((p_page::bigint - 1) * 25)
    )
    select jsonb_build_object(
      'total', (select count(*) from matches),
      'rows', coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('card_count', (
        select count(*) from public.cards where deck_id = r.id
      )) order by r.updated_at desc, r.id), '[]'::jsonb)
    ) from page_rows r
  );
end;
$$;

create function public.admin_deck_detail(p_id uuid)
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
      'topic_id', topic_id, 'row_version', row_version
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
  p_description text, p_description_en text, p_level_id uuid, p_topic_id uuid
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  actor uuid := private.require_content_admin();
  saved public.decks;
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

  if p_id is null then
    insert into public.decks (owner_id, kind, status, title, title_en, description, description_en, level_id, topic_id)
    values (actor, 'official', 'draft', p_title, p_title_en, p_description, p_description_en, p_level_id, p_topic_id)
    returning * into saved;
  else
    update public.decks
    set title = p_title, title_en = p_title_en, description = p_description,
        description_en = p_description_en, level_id = p_level_id, topic_id = p_topic_id,
        row_version = row_version + 1, updated_at = clock_timestamp()
    where id = p_id and kind = 'official' and row_version = p_expected_version
    returning * into saved;
    if not found then
      if not exists (select 1 from public.decks where id = p_id and kind = 'official') then
        raise sqlstate 'PT404' using message = 'Deck not found';
      end if;
      raise sqlstate 'PT409' using message = 'Deck version conflict';
    end if;
  end if;

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, changes)
  values (actor, case when p_id is null then 'deck.create' else 'deck.update' end, 'deck', saved.id,
    jsonb_build_object('previous_version', p_expected_version, 'row_version', saved.row_version));
  return jsonb_build_object('id', saved.id, 'row_version', saved.row_version);
end;
$$;

create function public.admin_create_deck(
  p_title text, p_title_en text, p_description text, p_description_en text, p_level_id uuid, p_topic_id uuid
)
returns jsonb
language sql security definer
set search_path = ''
as $$
  select private.save_official_deck(null, null, p_title, p_title_en, p_description, p_description_en, p_level_id, p_topic_id);
$$;

create function public.admin_update_deck(
  p_id uuid, p_expected_version bigint, p_title text, p_title_en text,
  p_description text, p_description_en text, p_level_id uuid, p_topic_id uuid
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
    p_description, p_description_en, p_level_id, p_topic_id);
end;
$$;

revoke all on private.official_deck_summaries from public, anon, authenticated;
revoke execute on function private.require_content_admin(),
  private.save_official_deck(uuid, bigint, text, text, text, text, uuid, uuid)
from public, anon, authenticated;

revoke execute on function public.admin_deck_overview(),
  public.admin_list_decks(text, public.deck_status, uuid, uuid, integer),
  public.admin_deck_detail(uuid),
  public.admin_create_deck(text, text, text, text, uuid, uuid),
  public.admin_update_deck(uuid, bigint, text, text, text, text, uuid, uuid)
from public, anon, authenticated;

grant execute on function public.admin_deck_overview(),
  public.admin_list_decks(text, public.deck_status, uuid, uuid, integer),
  public.admin_deck_detail(uuid),
  public.admin_create_deck(text, text, text, text, uuid, uuid),
  public.admin_update_deck(uuid, bigint, text, text, text, text, uuid, uuid)
to authenticated;
