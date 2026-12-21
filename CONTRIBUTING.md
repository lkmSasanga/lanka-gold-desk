# Contributing

Thanks for helping improve Gold desk! Bug reports, ideas and pull requests are all welcome.

## Getting set up

1. Fork the repository and clone your fork.
2. Install Node.js 20.9+ (`nvm use` reads `.nvmrc`) and run `npm install`.
3. Run `npm run dev`. The app works with the bundled sample data, so you don't need a database.
4. For scraper work, set up the Python environment as described in the README.

## Branches

| Branch    | Purpose                                                   |
| --------- | --------------------------------------------------------- |
| `main`    | Released, stable code. Only updated by merging `staging`. |
| `staging` | Integration branch. All pull requests target `staging`.   |

Changes are tested on `staging` first, then released by opening a pull request from
`staging` into `main`.

## Making a change

1. Create a branch from `staging`:
   `git fetch origin && git checkout -b feat/short-description origin/staging`.
2. Keep changes focused. One feature or fix per pull request is easiest to review.
3. Add or update tests when you change behaviour:
   - TypeScript analytics: `lib/*.test.ts` (Vitest)
   - Python scraper: `script/tests/` (pytest)
4. Before pushing, make sure everything passes:

   ```bash
   npm run check            # lint, typecheck, format check, tests
   npm run build
   cd script && pytest && ruff check . && ruff format --check .
   ```

5. Open a pull request **against `staging`** and fill in the template. CI runs the same checks.

## Code style

- TypeScript in strict mode; use the `@/` import alias for project files.
- Formatting is handled by Prettier (`npm run format`) and Ruff for Python (`ruff format`).
- Keep indicator maths in `lib/analytics.ts` as pure functions so they stay easy to test.
- Never commit secrets. `.env*` files (except the examples) are git-ignored.

## Commit messages

Short, imperative summaries work well, for example `Add 90-day moving average`. Prefixes like
`feat:`, `fix:` or `docs:` are welcome but not required.

## Scraping etiquette

The scraper reads a third-party website. Please don't increase how often it runs or add
aggressive crawling, and keep the identifying `User-Agent`.
