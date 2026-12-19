import "server-only";

import goldSample from "@/data/gold-history.json";
import { getPool } from "@/lib/db/pool";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { GoldDataFile, GoldDataMeta, GoldDayRow } from "@/lib/types";

const TABLE = "gold_prices_lk";
const DEFAULT_SOURCE = "ideabeam";
const DEFAULT_HISTORY_DAYS = 730;
const MAX_HISTORY_DAYS = 5000;

type LoaderOptions = {
  source: string;
  /** Maximum number of most-recent days to load. */
  limit: number;
};

function readOptions(): LoaderOptions {
  const source = process.env.GOLD_PRICE_SOURCE?.trim() || DEFAULT_SOURCE;
  const requested = Number.parseInt(process.env.GOLD_HISTORY_DAYS ?? "", 10);
  const limit = Number.isFinite(requested)
    ? Math.min(Math.max(requested, 1), MAX_HISTORY_DAYS)
    : DEFAULT_HISTORY_DAYS;
  return { source, limit };
}

function toNumericString(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function toDateOnly(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
}

/** Normalise a database row (numbers or strings) into the shape the analytics expect. */
function toGoldDayRow(r: Record<string, unknown>): GoldDayRow {
  return {
    price_date: toDateOnly(r.price_date),
    gold_ounce_lkr: toNumericString(r.gold_ounce_lkr),
    k24_1g_lkr: toNumericString(r.k24_1g_lkr) ?? "",
    k24_8g_lkr: toNumericString(r.k24_8g_lkr),
    k22_1g_lkr: toNumericString(r.k22_1g_lkr) ?? "",
    k22_8g_lkr: toNumericString(r.k22_8g_lkr) ?? "",
  };
}

function liveMeta(
  backend: "supabase" | "postgres",
  source: string,
  lastFetch: string | null,
): GoldDataMeta {
  const label = backend === "supabase" ? "Supabase" : "PostgreSQL";
  const ingest = lastFetch ? ` · last updated ${lastFetch.slice(0, 16).replace("T", " ")} UTC` : "";
  return {
    currency: "LKR",
    locale: "Sri Lanka",
    units: { k24_1g: "24K LKR/g", k22_1g: "22K LKR/g" },
    generatedAt: new Date().toISOString().slice(0, 10),
    sourceNote: `Live data from ${label} (source: ${source})${ingest}.`,
    backend,
  };
}

function latest(values: (string | null | undefined)[]): string | null {
  let max: string | null = null;
  for (const v of values) if (v && (!max || v > max)) max = v;
  return max;
}

async function loadFromSupabase({ source, limit }: LoaderOptions): Promise<GoldDataFile> {
  const supabase = createSupabaseServerClient();
  // Newest first + limit, so we never hit PostgREST's max-rows cap with stale data.
  const { data, error } = await supabase
    .from(TABLE)
    .select(
      "price_date, gold_ounce_lkr, k24_1g_lkr, k24_8g_lkr, k22_1g_lkr, k22_8g_lkr, fetched_at",
    )
    .eq("source", source)
    .order("price_date", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load ${TABLE} from Supabase: ${error.message}`);
  }

  const rows = (data ?? []) as Record<string, unknown>[];
  const history = rows.map(toGoldDayRow).reverse();
  const lastFetch = latest(rows.map((r) => r.fetched_at as string | null));
  return { history, meta: liveMeta("supabase", source, lastFetch) };
}

async function loadFromPostgres({ source, limit }: LoaderOptions): Promise<GoldDataFile> {
  const { rows } = await getPool().query<Record<string, unknown>>(
    `SELECT
       to_char(price_date, 'YYYY-MM-DD') AS price_date,
       gold_ounce_lkr::text AS gold_ounce_lkr,
       k24_1g_lkr::text     AS k24_1g_lkr,
       k24_8g_lkr::text     AS k24_8g_lkr,
       k22_1g_lkr::text     AS k22_1g_lkr,
       k22_8g_lkr::text     AS k22_8g_lkr,
       to_char(fetched_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS fetched_at
     FROM public.${TABLE}
     WHERE source = $1
     ORDER BY price_date DESC
     LIMIT $2`,
    [source, limit],
  );

  const history = rows.map(toGoldDayRow).reverse();
  const lastFetch = latest(rows.map((r) => r.fetched_at as string | null));
  return { history, meta: liveMeta("postgres", source, lastFetch) };
}

/** Bundled sample data, used when no database is configured (local dev / demos). */
export function getSampleGoldData(): GoldDataFile {
  const sample = goldSample as GoldDataFile;
  return {
    history: sample.history,
    meta: {
      ...sample.meta,
      backend: "sample",
      sourceNote:
        "Sample data for demonstration only. Configure Supabase or DATABASE_URL to show live prices.",
    },
  };
}

/**
 * Load daily gold prices from `public.gold_prices_lk`, in this order of preference:
 *
 * 1. Supabase (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLIC_KEY`)
 * 2. Direct Postgres (`DATABASE_URL`)
 * 3. Bundled sample JSON (`data/gold-history.json`)
 *
 * Database errors are thrown (not hidden behind sample data) so the user never sees
 * demo prices presented as real ones; `app/error.tsx` renders the failure.
 */
export async function getGoldData(): Promise<GoldDataFile> {
  const options = readOptions();

  if (isSupabaseConfigured()) return loadFromSupabase(options);
  if (process.env.DATABASE_URL?.trim()) return loadFromPostgres(options);
  return getSampleGoldData();
}
