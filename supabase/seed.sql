insert into public.levels (id, code, name, sort_order)
values
  ('14000000-0000-4000-8000-000000000005', 'N5', 'JLPT N5', 1),
  ('14000000-0000-4000-8000-000000000004', 'N4', 'JLPT N4', 2),
  ('14000000-0000-4000-8000-000000000003', 'N3', 'JLPT N3', 3),
  ('14000000-0000-4000-8000-000000000002', 'N2', 'JLPT N2', 4),
  ('14000000-0000-4000-8000-000000000001', 'N1', 'JLPT N1', 5)
on conflict (code) do nothing;

insert into public.topics (id, slug, name, name_en, sort_order)
values
  ('14000000-0000-4000-8000-000000000011', 'greetings', 'Chào hỏi', 'Greetings', 1),
  ('14000000-0000-4000-8000-000000000012', 'daily-life', 'Đời sống hằng ngày', 'Daily life', 2)
on conflict (slug) do update set name_en = excluded.name_en where topics.name_en is null;
