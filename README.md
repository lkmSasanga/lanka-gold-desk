# Lanka Gold Desk

**Is gold in Sri Lanka high, low or about normal right now?** Lanka Gold Desk is an open-source
dashboard that turns daily 22K and 24K prices (LKR) into charts and plain-language context.

[![CI](https://github.com/lkmSasanga/lanka-gold-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/lkmSasanga/lanka-gold-desk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[Quick start](#quick-start) · [Features](#features) · [Live data](#using-live-data-with-supabase-optional-not-enabled-yet) · [How the signal works](#how-the-signal-works) · [Roadmap](#roadmap)

![Gold desk dashboard showing 24K price with moving averages and Bollinger bands, a 22K vs 24K comparison, karat spread and the interpretation engine](docs/screenshots/dashboard.png)

<details>
<summary>Mobile view</summary>
<br>
<img src="docs/screenshots/mobile.png" alt="Gold desk on a phone: headline prices and daily, 7-day and 30-day changes" width="320">
</details>

_Screenshots use the bundled sample data, not live prices._

## Why this exists

Gold rate pages usually show today's price. They rarely show whether that price is unusual
compared with the last month, or how the 22K price compares with its share of 24K. This project
adds that context, with every formula open for you to read and check.

## Quick start

Requires **Node.js 20.9+** (see `.nvmrc`). No database, API key or account needed.

```bash
git clone https://github.com/lkmSasanga/lanka-gold-desk.git
cd lanka-gold-desk
npm install
npm run dev
```

Open <http://localhost:3000>. With no environment variables set, the dashboard shows the
bundled **sample data** from `data/gold-history.json` and labels it as such.

Or deploy your own copy:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FlkmSasanga%2Flanka-gold-desk)

## Features

- **Prices that match how gold is sold here:** 1g and 8g (1 pawn), in 22K and 24K
- **Trends:** daily, 7-day and 30-day change, with 7-day and 30-day moving averages
- **Context:** 20-day Bollinger bands (±2σ), z-score vs the 30-day mean and RSI(14)
- **Risk:** volatility of daily moves and 30-day max drawdown
- **22K vs 24K:** the 22K price against its theoretical 22/24 share of 24K, a rough view of
  retailer premium
- **Plain-language signal:** a simple, [fully documented](#how-the-signal-works) score instead of
  a black box

> **Not financial advice.** The signals are simple heuristics for research and education.
> Always do your own research before buying or selling gold.

## How it's built

| Part          | Tech                            | What it does                                            |
| ------------- | ------------------------------- | ------------------------------------------------------- |
| **Dashboard** | Next.js 16, React 19, Recharts  | Reads daily prices and renders the analytics            |
| **Scraper**   | Python 3.10+, BeautifulSoup     | Collects daily rates from IdeaBeam's public page        |
| **Storage**   | Supabase (Postgres) or Postgres | Stores one row per day; read-only to the public via RLS |

### Project status

| Part                     | Status                                    |
| ------------------------ | ----------------------------------------- |
| Dashboard and analytics  | ✅ Working, using bundled sample data     |
| Scraper (IdeaBeam)       | ✅ Built and tested, not running yet      |
| Live database (Supabase) | ⏸️ Supported in code, not connected yet   |
| Daily scheduled scraping | ⏸️ Workflow included, schedule turned off |

The live-data pipeline is written but not switched on yet. The next sections explain how to
enable it.

## Using live data with Supabase (optional, not enabled yet)

1. **Create a Supabase project** at <https://supabase.com>.
2. **Create the table and policies.** In the Supabase SQL Editor, run, in order:
   - [`script/sql/001_gold_prices_lk.sql`](script/sql/001_gold_prices_lk.sql): creates `public.gold_prices_lk`
   - [`script/sql/002_rls_public_read.sql`](script/sql/002_rls_public_read.sql): makes the table read-only for the public key
3. **Configure the dashboard.** Copy `.env.example` to `.env.local` and set:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLIC_KEY=your-anon-or-publishable-key
   ```

4. **Load prices** with the scraper (next section), then run `npm run dev`.

Optional settings:

| Variable            | Default    | Description                                                 |
| ------------------- | ---------- | ----------------------------------------------------------- |
| `GOLD_PRICE_SOURCE` | `ideabeam` | Which `source` value to read                                |
| `GOLD_HISTORY_DAYS` | `730`      | How many most-recent days to load (max 5000)                |
| `DATABASE_URL`      | (unset)    | Direct Postgres connection, used only if Supabase isn't set |

## The scraper

The scraper reads IdeaBeam's public gold price page, which shows roughly the last 50 trading
days. Running it once a day builds up a longer history over time.

```bash
cd script
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

python scrape_ideabeam.py          # scrape and print a summary
python scrape_ideabeam.py --json   # also print every parsed row as JSON
```

To write the rows to Supabase, copy `script/.env.example` to `script/.env` and set
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then:

```bash
python scrape_ideabeam.py --sync
```

> The **service role key** bypasses Row Level Security. Keep it secret: use it only for the
> scraper (locally or as a GitHub Actions secret), never in the Next.js app or a browser.

### Scheduled scraping with GitHub Actions

[`.github/workflows/scrape.yml`](.github/workflows/scrape.yml) runs the scraper on GitHub.
For now it only runs when started manually from the **Actions** tab. To scrape every day:

1. Add two repository secrets under **Settings → Secrets and variables → Actions**:
   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
2. Uncomment the `schedule` block at the top of the workflow file.

Without the secrets, the workflow scrapes and prints a summary but doesn't save anything.

## Deploying

The dashboard is a standard Next.js app, so it deploys to [Vercel](https://vercel.com) or
any Node.js host. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLIC_KEY` in your
host's environment settings. The page is regenerated in the background at most once an hour.

## Project structure

```text
app/                    Next.js App Router (page, layout, error boundary)
components/dashboard/   Dashboard UI and charts
lib/analytics.ts        Indicator maths (SMA, RSI, Bollinger, drawdown, signal)
lib/getGoldData.ts      Data loading: Supabase → Postgres → sample JSON
data/gold-history.json  Sample data for local development
script/                 Python scraper, SQL schema and tests
.github/workflows/      CI and the daily scrape job
```

## Development

```bash
npm run dev           # start the dev server
npm run check         # lint + typecheck + format check + tests
npm test              # unit tests (Vitest)
npm run format        # format with Prettier
npm run build         # production build
```

Scraper tests and linting:

```bash
cd script
pip install -r requirements-dev.txt
pytest
ruff check . && ruff format --check .
```

## How the signal works

The "Lean constructive / Neutral / Lean cautious" pill adds up a few simple rules for the
selected karat:

| Rule                                       | Score |
| ------------------------------------------ | ----- |
| Price above SMA7 and SMA7 above SMA30      | +1    |
| Price below SMA7 and SMA7 below SMA30      | −1    |
| z-score vs 30-day mean below −1 / above +1 | +1/−1 |
| RSI(14) below 35 / above 65                | ±0.5  |
| Price below lower / above upper Bollinger  | ±0.5  |

A total of **≥ 1.25** shows "Lean constructive" and **≤ −1.25** shows "Lean cautious".
See [`lib/analytics.ts`](lib/analytics.ts) for the details.

## Data source and attribution

Live prices are collected from [IdeaBeam](https://www.ideabeam.com/finance/rates/goldprice.php).
This project isn't affiliated with IdeaBeam. The prices belong to their publishers, so please
respect the site's terms of use and keep scraping to about once a day. The MIT license covers
this project's code, not third-party data. The bundled `data/gold-history.json` is sample data
for development only.

## Roadmap

- [ ] Connect a live database and turn on daily scraping
- [ ] Show the international spot price next to local prices, to chart Sri Lanka's local premium
- [ ] Add longer moving averages (90-day, 200-day)

Have another idea? [Open an issue](https://github.com/lkmSasanga/lanka-gold-desk/issues).

## Contributing

Pull requests are welcome, and the roadmap items above are good places to start. Please read
[CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) first. To report
a security problem, see [SECURITY.md](SECURITY.md).

If you find this project useful, a ⭐ helps other people discover it.

## License

[MIT](LICENSE) © [Malindu Sasanga](https://www.malindusasanga.com)
