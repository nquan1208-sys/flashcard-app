create type public.library_status as enum ('active', 'removed');
create type public.learning_state as enum ('new', 'learning', 'review', 'relearning');
create type public.study_mode as enum ('new_cards', 'due_review', 'free_practice');
create type public.study_status as enum ('active', 'paused', 'completed', 'cancelled');
create type public.study_item_status as enum ('pending', 'learning', 'completed', 'skipped');
create type public.deletion_job_status as enum ('queued', 'running', 'completed', 'failed');

create table public.user_decks (
  user_id uuid not null,
  deck_id uuid not null,
  status public.library_status not null default 'active',
  learning_generation integer not null default 1,
  added_at timestamptz not null default now(),
  removed_at timestamptz,
  last_studied_at timestamptz,
  last_reset_at timestamptz,
  primary key (user_id, deck_id),
  constraint library_generation_positive check (learning_generation > 0),
  constraint library_removal_consistent check ((status = 'active' AND removed_at IS NULL) OR (status = 'removed' AND removed_at IS NOT NULL)),
  constraint library_user foreign key (user_id)
    references public.profiles (id) on delete cascade,
  constraint library_deck foreign key (deck_id)
    references public.decks (id) on delete cascade
);
create index user_decks_user_id_status_last_studied_at_idx on public.user_decks (user_id, status, last_studied_at);
create index user_decks_deck_id_idx on public.user_decks (deck_id);

create table public.card_progress (
  user_id uuid not null,
  card_id uuid not null,
  deck_id uuid not null,
  learning_generation integer not null,
  state public.learning_state not null default 'new',
  due_at timestamptz,
  last_reviewed_at timestamptz,
  review_count integer not null default 0,
  lapse_count integer not null default 0,
  scheduler_version varchar(50) not null,
  scheduler_state jsonb not null default '{}'::jsonb,
  row_version bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id),
  constraint progress_versions_positive check (learning_generation > 0 AND row_version > 0),
  constraint progress_counts_valid check (review_count >= 0 AND lapse_count >= 0 AND lapse_count <= review_count),
  constraint progress_review_due_required check (state = 'new' OR due_at IS NOT NULL),
  constraint progress_membership foreign key (user_id, deck_id)
    references public.user_decks (user_id, deck_id) on delete cascade,
  constraint progress_card_deck foreign key (card_id, deck_id)
    references public.cards (id, deck_id) on delete restrict
);
create index card_progress_user_id_due_at_idx on public.card_progress (user_id, due_at);
create index card_progress_user_id_deck_id_learning_generation_state_idx on public.card_progress (user_id, deck_id, learning_generation, state);
create index card_progress_card_id_deck_id_idx on public.card_progress (card_id, deck_id);

create table public.card_notes (
  user_id uuid not null,
  card_id uuid not null,
  body varchar(5000) not null,
  row_version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id),
  constraint notes_body_valid check (char_length(btrim(body)) BETWEEN 1 AND 5000),
  constraint notes_version_positive check (row_version > 0),
  constraint notes_user foreign key (user_id)
    references public.profiles (id) on delete cascade,
  constraint notes_card foreign key (card_id)
    references public.cards (id) on delete restrict
);
create index card_notes_card_id_idx on public.card_notes (card_id);

create table public.study_sessions (
  id uuid primary key not null default gen_random_uuid(),
  user_id uuid not null,
  deck_id uuid,
  mode public.study_mode not null,
  status public.study_status not null default 'active',
  direction public.study_direction not null,
  reading_visibility public.reading_visibility not null,
  settings_snapshot jsonb not null default '{}'::jsonb,
  writer_device_id uuid not null,
  writer_epoch bigint not null default 1,
  row_version bigint not null default 1,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz,
  unique (id, user_id),
  constraint sessions_versions_positive check (writer_epoch > 0 AND row_version > 0),
  constraint sessions_end_consistent check ((status IN ('active', 'paused') AND ended_at IS NULL) OR (status IN ('completed', 'cancelled') AND ended_at IS NOT NULL)),
  constraint sessions_user foreign key (user_id)
    references public.profiles (id) on delete cascade,
  constraint sessions_deck foreign key (deck_id)
    references public.decks (id) on delete no action
);
create index study_sessions_user_id_status_updated_at_idx on public.study_sessions (user_id, status, updated_at);
create index study_sessions_deck_id_idx on public.study_sessions (deck_id);

create table public.study_session_items (
  id uuid primary key not null default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null,
  card_id uuid not null,
  deck_id uuid not null,
  card_revision_id uuid not null,
  learning_generation integer not null,
  position integer not null,
  status public.study_item_status not null default 'pending',
  next_attempt integer not null default 1,
  expected_progress_version bigint not null default 0,
  answer_revealed_at timestamptz,
  next_in_session_at timestamptz,
  completed_at timestamptz,
  unique (id, user_id),
  unique (session_id, position),
  unique (session_id, card_id),
  constraint items_position_attempt_valid check (position >= 0 AND next_attempt > 0),
  constraint items_versions_valid check (learning_generation > 0 AND expected_progress_version >= 0),
  constraint items_session_owner foreign key (session_id, user_id)
    references public.study_sessions (id, user_id) on delete cascade,
  constraint items_card_deck foreign key (card_id, deck_id)
    references public.cards (id, deck_id) on delete restrict,
  constraint items_card_revision foreign key (card_id, card_revision_id)
    references public.card_revisions (card_id, id) on delete restrict
);
create index study_session_items_session_id_status_next_in_session_at_idx on public.study_session_items (session_id, status, next_in_session_at);
create index study_session_items_user_id_deck_id_idx on public.study_session_items (user_id, deck_id);
create index study_session_items_card_id_deck_id_idx on public.study_session_items (card_id, deck_id);
create index study_session_items_card_id_card_revision_id_idx on public.study_session_items (card_id, card_revision_id);

create table public.review_events (
  id uuid primary key not null default gen_random_uuid(),
  user_id uuid not null,
  session_item_id uuid not null,
  client_event_id uuid not null,
  attempt integer not null,
  rating smallint not null,
  expected_progress_version bigint not null,
  writer_epoch bigint not null,
  scheduler_version varchar(50) not null,
  previous_progress jsonb not null,
  resulting_progress jsonb not null,
  next_due_at timestamptz not null,
  reviewed_at timestamptz not null default now(),
  study_local_date date not null,
  study_timezone varchar(64) not null,
  client_occurred_at timestamptz,
  unique (user_id, client_event_id),
  unique (session_item_id, attempt),
  constraint reviews_rating_valid check (rating BETWEEN 1 AND 4),
  constraint reviews_versions_valid check (attempt > 0 AND writer_epoch > 0 AND expected_progress_version >= 0),
  constraint reviews_item_owner foreign key (session_item_id, user_id)
    references public.study_session_items (id, user_id) on delete cascade
);
create index review_events_user_id_reviewed_at_idx on public.review_events (user_id, reviewed_at);
create index review_events_user_id_study_local_date_idx on public.review_events (user_id, study_local_date);
create index review_events_session_item_id_user_id_idx on public.review_events (session_item_id, user_id);

create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action varchar(100) not null,
  target_type varchar(100) not null,
  target_id uuid,
  reason text,
  changes jsonb not null default '{}'::jsonb,
  request_id uuid,
  created_at timestamptz not null default now(),
  constraint audit_actor foreign key (actor_id)
    references public.profiles (id) on delete set null
);
create index admin_audit_logs_actor_id_created_at_idx on public.admin_audit_logs (actor_id, created_at);
create index admin_audit_logs_target_type_target_id_created_at_idx on public.admin_audit_logs (target_type, target_id, created_at);
create index admin_audit_logs_created_at_idx on public.admin_audit_logs (created_at);

create table public.account_deletion_jobs (
  id uuid primary key not null default gen_random_uuid(),
  user_id uuid,
  subject_auth_user_id uuid,
  status public.deletion_job_status not null default 'queued',
  checkpoint jsonb not null default '{}'::jsonb,
  last_error_code varchar(100),
  attempt_count integer not null default 0,
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint deletion_attempts_valid check (attempt_count >= 0),
  constraint deletion_completion_valid check (status <> 'completed' OR (completed_at IS NOT NULL AND subject_auth_user_id IS NULL)),
  constraint deletion_user foreign key (user_id)
    references public.profiles (id) on delete set null
);
create index account_deletion_jobs_user_id_requested_at_idx on public.account_deletion_jobs (user_id, requested_at);
create index account_deletion_jobs_status_requested_at_idx on public.account_deletion_jobs (status, requested_at);
create unique index study_sessions_one_open_scheduled
  on public.study_sessions (user_id)
  where mode <> 'free_practice' and status in ('active', 'paused');

create unique index account_deletion_one_unfinished
  on public.account_deletion_jobs (user_id)
  where user_id is not null and status <> 'completed';

alter table public.user_decks enable row level security;
alter table public.card_progress enable row level security;
alter table public.card_notes enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_session_items enable row level security;
alter table public.review_events enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.account_deletion_jobs enable row level security;

revoke all on public.user_decks, public.card_progress, public.card_notes, public.study_sessions,
  public.study_session_items, public.review_events, public.admin_audit_logs, public.account_deletion_jobs
  from public, anon, authenticated;
revoke all on sequence public.admin_audit_logs_id_seq from public, anon, authenticated;
grant select on public.user_decks, public.card_progress, public.card_notes, public.study_sessions,
  public.study_session_items, public.review_events to authenticated;

create policy user_decks_select_own_active on public.user_decks
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.account_access
      where user_id = user_decks.user_id and status = 'active'
    )
  );

create policy card_progress_select_own_active on public.card_progress
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.account_access
      where user_id = card_progress.user_id and status = 'active'
    )
  );

create policy card_notes_select_own_active on public.card_notes
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.account_access
      where user_id = card_notes.user_id and status = 'active'
    )
  );

create policy study_sessions_select_own_active on public.study_sessions
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.account_access
      where user_id = study_sessions.user_id and status = 'active'
    )
  );

create policy study_session_items_select_own_active on public.study_session_items
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.account_access
      where user_id = study_session_items.user_id and status = 'active'
    )
  );

create policy review_events_select_own_active on public.review_events
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.account_access
      where user_id = review_events.user_id and status = 'active'
    )
  );
