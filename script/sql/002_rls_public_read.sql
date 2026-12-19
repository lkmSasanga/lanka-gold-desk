-- Row Level Security for public.gold_prices_lk
-- Run in the Supabase SQL Editor after 001_gold_prices_lk.sql.
--
-- Model:
--   * anon / authenticated  -> read-only (the web dashboard uses the public key)
--   * service_role          -> bypasses RLS; used ONLY by the scraper (never in the browser)
--
-- This also removes the older policies that let the public key insert/update rows.
-- If you ran a previous version of this project, re-run this file.

alter table public.gold_prices_lk enable row level security;

drop policy if exists "gold_prices_lk_insert_anon_ideabeam" on public.gold_prices_lk;
drop policy if exists "gold_prices_lk_update_anon_ideabeam" on public.gold_prices_lk;
drop policy if exists "gold_prices_lk_select_anon" on public.gold_prices_lk;
drop policy if exists "gold_prices_lk_select_public" on public.gold_prices_lk;

create policy "gold_prices_lk_select_public"
  on public.gold_prices_lk
  for select
  to anon, authenticated
  using (true);

-- Defence in depth: make sure the public roles hold no write grants on the table.
revoke insert, update, delete, truncate on public.gold_prices_lk from anon, authenticated;
