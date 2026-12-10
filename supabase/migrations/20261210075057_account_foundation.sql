create type public.app_role as enum ('learner', 'admin');
create type public.account_status as enum ('active', 'locked', 'deleting');
create type public.study_direction as enum (
  'japanese_to_vietnamese', 'vietnamese_to_japanese', 'image_to_answer'
);
create type public.reading_visibility as enum ('visible', 'hidden', 'on_tap');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name varchar(100) not null default 'Người học',
  avatar_asset_id uuid,
  timezone varchar(64) not null default 'Asia/Ho_Chi_Minh',
  locale varchar(16) not null default 'vi',
  default_direction public.study_direction not null default 'japanese_to_vietnamese',
  default_reading_visibility public.reading_visibility not null default 'on_tap',
  new_cards_per_session smallint not null default 10,
  review_cards_per_session smallint not null default 30,
  shuffle_cards boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  constraint profiles_name_valid check (char_length(btrim(display_name)) between 1 and 100),
  constraint profiles_version_positive check (row_version > 0),
  constraint profiles_new_limit check (new_cards_per_session between 1 and 100),
  constraint profiles_review_limit check (review_cards_per_session between 1 and 500)
);

create index profiles_avatar_asset_id_idx on public.profiles (avatar_asset_id);

create table public.account_access (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role public.app_role not null default 'learner',
  status public.account_status not null default 'active',
  status_reason text,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index account_access_role_status_idx on public.account_access (role, status);
create index account_access_updated_by_idx on public.account_access (updated_by);

alter table public.profiles enable row level security;
alter table public.account_access enable row level security;

revoke all on public.profiles, public.account_access from public, anon, authenticated;
grant select on public.profiles, public.account_access to authenticated;

create policy account_access_select_own_active on public.account_access
  for select to authenticated
  using (user_id = (select auth.uid()) and status = 'active');

create policy profiles_select_own_active on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    and exists (
      select 1 from public.account_access
      where user_id = profiles.id and status = 'active'
    )
  );

create schema if not exists private;

create function private.initialize_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.account_access (user_id) values (new.id);
  return new;
end;
$$;

revoke all on function private.initialize_account() from public, anon, authenticated;

create trigger initialize_account_after_signup
  after insert on auth.users
  for each row execute function private.initialize_account();

insert into public.profiles (id) select id from auth.users;
insert into public.account_access (user_id) select id from public.profiles;
