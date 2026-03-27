-- Sri Lanka gold prices scraped from IdeaBeam (22K / 24K focus)
-- Run in Supabase SQL Editor

create table if not exists public.gold_prices_lk (
  id uuid primary key default gen_random_uuid (),
  price_date date not null,
  -- From IdeaBeam tables; LKR amounts as shown on site (numeric for aggregation)
  gold_ounce_lkr numeric(14, 2),
  k24_1g_lkr numeric(12, 2) not null,
  k24_8g_lkr numeric(14, 2),
  k22_1g_lkr numeric(12, 2) not null,
  k22_8g_lkr numeric(14, 2) not null,
  source text not null default 'ideabeam',
  fetched_at timestamptz not null default now(),
  constraint gold_prices_lk_source_date_key unique (source, price_date)
);

create index if not exists idx_gold_prices_lk_price_date
  on public.gold_prices_lk (price_date desc);

create index if not exists idx_gold_prices_lk_source
  on public.gold_prices_lk (source);

comment on table public.gold_prices_lk is 'Daily LK gold rates; k24_8g may be derived (8 × k24_1g) when history table omits 8g column.';

-- Optional: keep updated_at in sync on upsert (create function in Supabase if you use triggers)
-- alter table public.gold_prices_lk add column updated_at timestamptz default now();
