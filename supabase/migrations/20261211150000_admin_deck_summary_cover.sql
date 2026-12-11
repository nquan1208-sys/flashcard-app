create or replace view private.official_deck_summaries as
select d.id, d.title, d.title_en, d.status, d.updated_at, d.level_id, d.topic_id,
       l.name as level_name, t.name as topic_name, t.name_en as topic_name_en,
       d.cover_asset_id
from public.decks d
left join public.levels l on l.id = d.level_id
left join public.topics t on t.id = d.topic_id
where d.kind = 'official';
