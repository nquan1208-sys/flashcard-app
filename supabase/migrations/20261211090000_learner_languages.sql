update public.profiles set locale = 'vi' where locale not in ('vi', 'en');

alter table public.profiles
  add constraint profiles_locale_supported check (locale in ('vi', 'en'));

alter type public.study_direction rename value 'japanese_to_vietnamese' to 'japanese_to_meaning';
alter type public.study_direction rename value 'vietnamese_to_japanese' to 'meaning_to_japanese';

alter table public.card_revisions
  add column back_text_en varchar(2000),
  add column example_translation_en varchar(2000),
  add column content_note_en varchar(2000),
  drop constraint revisions_answer_required,
  add constraint revisions_answer_required check (
    coalesce(btrim(back_text), '') <> ''
    or coalesce(btrim(back_text_en), '') <> ''
    or back_asset_id is not null
  );

alter table public.decks
  add column title_en varchar(100),
  add column description_en varchar(2000);

alter table public.topics add column name_en varchar(100);
