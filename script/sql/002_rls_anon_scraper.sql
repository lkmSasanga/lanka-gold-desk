-- Allow the browser/scraper anon key to read and upsert rows sourced from IdeaBeam.
-- Run in Supabase SQL Editor after 001_gold_prices_lk.sql.
-- Tighten policies in production if you expose this key publicly.

alter table public.gold_prices_lk enable row level security;

drop policy if exists "gold_prices_lk_select_anon" on public.gold_prices_lk;
drop policy if exists "gold_prices_lk_insert_anon_ideabeam" on public.gold_prices_lk;
drop policy if exists "gold_prices_lk_update_anon_ideabeam" on public.gold_prices_lk;

create policy "gold_prices_lk_select_anon"
  on public.gold_prices_lk
  for select
  to anon
  using (true);

create policy "gold_prices_lk_insert_anon_ideabeam"
  on public.gold_prices_lk
  for insert
  to anon
  with check (source = 'ideabeam');

create policy "gold_prices_lk_update_anon_ideabeam"
  on public.gold_prices_lk
  for update
  to anon
  using (source = 'ideabeam')
  with check (source = 'ideabeam');
