import "server-only";

import goldFallback from "@/data/gold-history.json";
import { getPool } from "@/lib/db/pool";
import type { GoldDataFile, GoldDayRow } from "@/lib/types";

type DbRow = {
  price_date: string;
  gold_ounce_lkr: string | null;
  k24_1g_lkr: string;
  k24_8g_lkr: string | null;
  k22_1g_lkr: string;
  k22_8g_lkr: string;
  last_fetched_at: string | null;
};

function rowToHistory(r: DbRow): GoldDayRow {
  return {
    price_date: r.price_date,
    gold_ounce_lkr: r.gold_ounce_lkr,
    k24_1g_lkr: r.k24_1g_lkr,
    k24_8g_lkr: r.k24_8g_lkr,
    k22_1g_lkr: r.k22_1g_lkr,
    k22_8g_lkr: r.k22_8g_lkr,
  };
}

function asGoldDataFile(
  history: GoldDayRow[],
  meta: GoldDataFile["meta"],
): GoldDataFile {
  return { meta, history };
}

/** JSON sample when DATABASE_URL is unset (local dev / demos). */
export function getStaticGoldData(): GoldDataFile {
  return goldFallback as GoldDataFile;
}

/**
 * Load `public.gold_prices_lk` when `DATABASE_URL` is set; otherwise sample JSON.
 * Optional `GOLD_PRICE_SOURCE` (default `ideabeam`) matches the `source` column.
 */
export async function getGoldData(): Promise<GoldDataFile> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    const s = getStaticGoldData();
    return asGoldDataFile(s.history, {
      ...s.meta,
      sourceNote:
        s.meta.sourceNote ??
        "Set DATABASE_URL to read live rows from public.gold_prices_lk.",
    });
  }

  const source = process.env.GOLD_PRICE_SOURCE?.trim() || "ideabeam";
  const pool = getPool();
  const { rows } = await pool.query<DbRow>(
    `SELECT
       to_char(price_date, 'YYYY-MM-DD') AS price_date,
       gold_ounce_lkr::text AS gold_ounce_lkr,
       k24_1g_lkr::text AS k24_1g_lkr,
       k24_8g_lkr::text AS k24_8g_lkr,
       k22_1g_lkr::text AS k22_1g_lkr,
       k22_8g_lkr::text AS k22_8g_lkr,
       (max(fetched_at) OVER ())::text AS last_fetched_at
     FROM public.gold_prices_lk
     WHERE source = $1
     ORDER BY price_date ASC`,
    [source],
  );

  const history = rows.map(rowToHistory);
  const lastFetch = rows.length ? rows[0].last_fetched_at : null;

  return asGoldDataFile(history, {
    currency: "LKR",
    locale: "Sri Lanka",
    units: {
      k24_1g: "24K LKR/g",
      k22_1g: "22K LKR/g",
    },
    generatedAt: new Date().toISOString().slice(0, 10),
    sourceNote: `PostgreSQL · source=${source}${lastFetch ? ` · latest ingest ${lastFetch}` : ""}`,
  });
}
