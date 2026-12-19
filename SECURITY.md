# Security policy

## Reporting a vulnerability

Please **don't open a public issue** for security problems. Instead, report them privately
through GitHub's [private vulnerability reporting](https://github.com/lkmSasanga/analyse-gold-price-web/security/advisories/new).

Include what you found, how to reproduce it, and its possible impact. You can expect an
initial response within a week.

## Keys and secrets

- The dashboard uses only the Supabase **public (anon/publishable) key**. The database must
  allow that key to **read** `gold_prices_lk` and nothing else; see
  `script/sql/002_rls_public_read.sql`.
- The scraper uses the **service role key**. Keep it out of the web app, the browser and git.
  In CI, store it as a GitHub Actions secret.
- If a secret is ever committed, rotate it in Supabase straight away. Deleting the commit
  isn't enough.
