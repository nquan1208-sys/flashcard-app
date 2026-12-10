create type public.asset_scope as enum ('personal', 'official');
create type public.asset_status as enum ('pending', 'ready', 'pending_delete');
create type public.deck_kind as enum ('official', 'personal');
create type public.deck_status as enum ('draft', 'active', 'published', 'archived', 'withdrawn');
create type public.card_kind as enum ('vocabulary', 'general');
create type public.card_status as enum ('draft', 'active', 'archived', 'withdrawn');

create table public.levels (
  id uuid primary key default gen_random_uuid(),
  code varchar(20) not null unique,
  name varchar(100) not null,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  slug varchar(100) not null unique,
  name varchar(100) not null,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid constraint assets_owner references public.profiles (id) on delete set null,
  scope public.asset_scope not null,
  bucket_id varchar(100) not null,
  object_path text not null,
  mime_type varchar(100) not null,
  size_bytes bigint not null,
  width integer,
  height integer,
  status public.asset_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (bucket_id, object_path),
  constraint assets_personal_owner_required check (scope = 'official' or owner_id is not null),
  constraint assets_image_types check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  constraint assets_size_limit check (size_bytes > 0 and size_bytes <= 5242880),
  constraint assets_width_positive check (width is null or width > 0),
  constraint assets_height_positive check (height is null or height > 0)
);

create index media_assets_owner_id_status_idx on public.media_assets (owner_id, status);
create index media_assets_scope_status_idx on public.media_assets (scope, status);

alter table public.profiles
  add constraint profile_avatar foreign key (avatar_asset_id)
  references public.media_assets (id) on delete set null;

create table public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null constraint decks_owner references public.profiles (id) on delete restrict,
  kind public.deck_kind not null,
  status public.deck_status not null,
  title varchar(100) not null,
  description varchar(2000),
  level_id uuid constraint decks_level references public.levels (id) on delete restrict,
  topic_id uuid constraint decks_topic references public.topics (id) on delete restrict,
  cover_asset_id uuid constraint decks_cover references public.media_assets (id) on delete restrict,
  row_version bigint not null default 1,
  published_at timestamptz,
  archived_at timestamptz,
  withdrawn_at timestamptz,
  withdrawal_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint decks_title_valid check (char_length(btrim(title)) between 1 and 100),
  constraint decks_kind_status_valid check (
    (kind = 'personal' and status in ('active', 'archived'))
    or (kind = 'official' and status in ('draft', 'published', 'archived', 'withdrawn'))
  ),
  constraint decks_version_positive check (row_version > 0)
);

create index decks_owner_id_status_updated_at_idx on public.decks (owner_id, status, updated_at);
create index decks_kind_status_published_at_idx on public.decks (kind, status, published_at);
create index decks_level_id_status_idx on public.decks (level_id, status);
create index decks_topic_id_status_idx on public.decks (topic_id, status);
create index decks_cover_asset_id_idx on public.decks (cover_asset_id);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null constraint cards_deck references public.decks (id) on delete cascade,
  kind public.card_kind not null default 'vocabulary',
  status public.card_status not null default 'draft',
  current_revision_id uuid,
  draft_revision_id uuid,
  sort_order integer not null default 0,
  row_version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, deck_id),
  constraint cards_live_revision_required check (status = 'draft' or current_revision_id is not null),
  constraint cards_version_positive check (row_version > 0)
);

create index cards_deck_id_status_sort_order_idx on public.cards (deck_id, status, sort_order);
create index cards_id_current_revision_id_idx on public.cards (id, current_revision_id);
create index cards_id_draft_revision_id_idx on public.cards (id, draft_revision_id);

create table public.card_revisions (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null constraint revisions_card references public.cards (id) on delete cascade,
  revision_number integer not null,
  front_text varchar(500),
  reading varchar(500),
  back_text varchar(2000),
  front_asset_id uuid constraint revisions_front_asset references public.media_assets (id) on delete restrict,
  back_asset_id uuid constraint revisions_back_asset references public.media_assets (id) on delete restrict,
  example_text varchar(2000),
  example_reading varchar(2000),
  example_translation varchar(2000),
  content_note varchar(2000),
  created_by uuid constraint revisions_author references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (card_id, revision_number),
  unique (card_id, id),
  constraint revisions_number_positive check (revision_number > 0),
  constraint revisions_front_required check (coalesce(btrim(front_text), '') <> '' or front_asset_id is not null),
  constraint revisions_answer_required check (coalesce(btrim(back_text), '') <> '' or back_asset_id is not null)
);

create index card_revisions_front_asset_id_idx on public.card_revisions (front_asset_id);
create index card_revisions_back_asset_id_idx on public.card_revisions (back_asset_id);
create index card_revisions_created_by_idx on public.card_revisions (created_by);

alter table public.cards
  add constraint cards_current_revision foreign key (id, current_revision_id)
    references public.card_revisions (card_id, id) on delete no action,
  add constraint cards_draft_revision foreign key (id, draft_revision_id)
    references public.card_revisions (card_id, id) on delete no action;

alter table public.levels enable row level security;
alter table public.topics enable row level security;
alter table public.media_assets enable row level security;
alter table public.decks enable row level security;
alter table public.cards enable row level security;
alter table public.card_revisions enable row level security;

revoke all on public.levels, public.topics, public.media_assets, public.decks, public.cards,
  public.card_revisions from public, anon, authenticated;
grant select on public.levels, public.topics, public.decks to anon, authenticated;
grant select on public.cards, public.card_revisions to authenticated;

create policy levels_select_active on public.levels
  for select to anon, authenticated using (is_active);

create policy topics_select_active on public.topics
  for select to anon, authenticated using (is_active);

create policy decks_select_published on public.decks
  for select to anon using (kind = 'official' and status = 'published');

create policy decks_select_authenticated on public.decks
  for select to authenticated
  using (
    (kind = 'official' and status = 'published')
    or exists (
      select 1 from public.account_access as access
      where access.user_id = (select auth.uid()) and access.status = 'active'
        and (
          (decks.kind = 'official' and access.role = 'admin')
          or (decks.kind = 'personal' and decks.owner_id = access.user_id)
        )
    )
  );

create policy cards_select_managed on public.cards
  for select to authenticated
  using (
    -- Deck RLS gates ownership. Published decks also need the admin check here.
    exists (
      select 1 from public.decks as deck
      where deck.id = cards.deck_id
        and (
          deck.kind = 'personal'
          or (select exists (
            select 1 from public.account_access as access
            where access.user_id = (select auth.uid())
              and access.status = 'active' and access.role = 'admin'
          ))
        )
    )
  );

create policy card_revisions_select_managed on public.card_revisions
  for select to authenticated
  using (exists (select 1 from public.cards where id = card_revisions.card_id));
