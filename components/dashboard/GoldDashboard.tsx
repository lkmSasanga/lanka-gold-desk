"use client";

import { useMemo, useState } from "react";
import { buildChartSeries, parseHistory, summarize } from "@/lib/analytics";
import type { GoldDataFile, KaratFocus } from "@/lib/types";
import { changeTone, formatPct, karatLabel, lkr } from "./format";
import { KaratCompareChart } from "./KaratCompareChart";
import { PriceBandsChart } from "./PriceBandsChart";
import { SignalPill } from "./SignalPill";
import { SpreadChart } from "./SpreadChart";
import { Stat } from "./Stat";

const FOCUS_OPTIONS: readonly KaratFocus[] = ["k24", "k22"];

function EmptyState({ sourceNote }: { sourceNote?: string }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center px-4 py-20 text-center">
      <h1 className="font-serif text-3xl text-zinc-100">No price rows yet</h1>
      <p className="mt-4 text-zinc-400">
        The database returned no rows for{" "}
        <code className="rounded bg-white/10 px-1.5 py-0.5 text-sm text-amber-200/90">
          public.gold_prices_lk
        </code>
        . Run the scraper with{" "}
        <code className="rounded bg-white/10 px-1.5 py-0.5 text-sm">--sync</code>, or remove the
        database environment variables to use the bundled sample data.
      </p>
      {sourceNote ? <p className="mt-6 text-sm text-zinc-500">{sourceNote}</p> : null}
    </main>
  );
}

export function GoldDashboard({ data }: { data: GoldDataFile }) {
  const [focus, setFocus] = useState<KaratFocus>("k24");
  const rows = useMemo(() => parseHistory(data.history), [data.history]);
  const chart = useMemo(() => buildChartSeries(rows, focus), [rows, focus]);
  const summary = useMemo(() => (rows.length > 0 ? summarize(rows, focus) : null), [rows, focus]);

  if (summary == null) {
    return <EmptyState sourceNote={data.meta.sourceNote} />;
  }

  const isSample = data.meta.backend === "sample";
  const karat = karatLabel(focus);
  const last = summary.latest;
  const price1g = last[focus];
  const price8g = focus === "k24" ? last.k24_8g : last.k22_8g;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6 lg:px-8">
      <header className="border-b border-white/10 pb-8">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-amber-500/80">
          Sri Lanka · {data.meta.currency}
        </p>
        <h1 className="mt-2 flex flex-wrap items-center gap-3 font-serif text-4xl font-medium tracking-tight text-zinc-50 sm:text-5xl">
          Gold desk
          {isSample ? (
            <span className="rounded-full bg-sky-500/15 px-3 py-1 font-sans text-xs font-semibold uppercase tracking-wide text-sky-200 ring-1 ring-sky-500/30">
              Sample data
            </span>
          ) : null}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-400">
          {data.meta.sourceNote ?? "Retail 22K & 24K quotes in LKR. Research only."} Use moving
          averages, volatility, and band position to think about timing, not as trading advice.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Karat"
            className="inline-flex rounded-full bg-zinc-900/80 p-1 ring-1 ring-white/10"
          >
            {FOCUS_OPTIONS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={focus === k}
                onClick={() => setFocus(k)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  focus === k
                    ? "bg-amber-500/20 text-amber-100 shadow-inner"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {karatLabel(k)} analytics
              </button>
            ))}
          </div>
          <SignalPill signal={summary.signal} />
        </div>
      </header>

      <section aria-label="Key figures" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={`${karat} · 1 gram (latest)`}
          value={lkr.format(price1g)}
          hint={`As of ${last.date}`}
        />
        <Stat label={`${karat} · 8 gram`} value={lkr.format(price8g)} />
        <Stat
          label="Daily · 7D · 30D change"
          value={
            <span className="inline-flex flex-wrap gap-x-2 gap-y-1">
              <span className={changeTone(summary.changes.d1)}>
                {formatPct(summary.changes.d1)}
              </span>
              <span className="text-zinc-600">·</span>
              <span className={changeTone(summary.changes.d7)}>
                {formatPct(summary.changes.d7)}
              </span>
              <span className="text-zinc-600">·</span>
              <span className={changeTone(summary.changes.d30)}>
                {formatPct(summary.changes.d30)}
              </span>
            </span>
          }
        />
        <Stat
          label="22K vs theoretical 22/24 blend"
          value={`${summary.spread.lastPct.toFixed(2)}%`}
          hint={
            summary.spread.mean30Pct != null
              ? `30D avg deviation ${summary.spread.mean30Pct.toFixed(2)}%`
              : undefined
          }
        />
      </section>

      <section aria-label="Indicators" className="mt-4 grid gap-4 lg:grid-cols-3">
        <Stat
          label="SMA7 vs SMA30 (last)"
          value={
            summary.sma.window7 != null && summary.sma.window30 != null
              ? `${lkr.format(summary.sma.window7)} · ${lkr.format(summary.sma.window30)}`
              : "—"
          }
        />
        <Stat
          label="Volatility of daily moves"
          value={
            summary.volatility.d7 != null && summary.volatility.d30 != null
              ? `${formatPct(summary.volatility.d7, 3)} (7D) · ${formatPct(summary.volatility.d30, 3)} (30D)`
              : "—"
          }
          hint="Rolling stdev of 1-day % changes"
        />
        <Stat
          label="30D max drawdown · Z vs 30D · RSI(14)"
          value={
            <>
              <span className="text-rose-300">
                {summary.maxDrawdownPct30 != null ? `${summary.maxDrawdownPct30.toFixed(2)}%` : "—"}
              </span>
              <span className="text-zinc-600"> · </span>
              <span>{summary.zScoreVs30 != null ? summary.zScoreVs30.toFixed(2) : "—"}</span>
              <span className="text-zinc-600"> · </span>
              <span>{summary.rsi14 != null ? summary.rsi14.toFixed(1) : "—"}</span>
            </>
          }
          hint="Drawdown on selected karat series (trailing 30 rows)"
        />
      </section>

      <section className="mt-10 rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent p-4 sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-xl text-zinc-100">Price & bands</h2>
            <p className="text-sm text-zinc-500">
              {karat} 1g with SMA7, SMA30, and 20D Bollinger (±2σ)
            </p>
          </div>
          <p className="text-xs text-zinc-600">
            Band position:{" "}
            <span className="text-zinc-400">{summary.positionVsBands.replace("_", " ")}</span>
          </p>
        </div>
        <div className="mt-6 h-[340px] min-h-[200px] w-full min-w-0">
          <PriceBandsChart data={chart} focus={focus} />
        </div>
      </section>

      <section className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
          <h2 className="font-serif text-xl text-zinc-100">22K vs 24K</h2>
          <p className="text-sm text-zinc-500">
            Both karats (1g) to see the wedge between jewellery and pure pricing.
          </p>
          <div className="mt-4 h-[280px] min-h-[200px] w-full min-w-0">
            <KaratCompareChart data={chart} />
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
          <h2 className="font-serif text-xl text-zinc-100">Karat basis slippage</h2>
          <p className="text-sm text-zinc-500">
            How far 22K trades vs a theoretical <span className="text-zinc-400">22÷24</span> fair
            blend of 24K, useful for judging retailer premia.
          </p>
          <div className="mt-4 h-[280px] min-h-[200px] w-full min-w-0">
            <SpreadChart data={chart} />
          </div>
        </div>
      </section>

      <section className="mt-10 rounded-3xl border border-amber-500/20 bg-amber-500/[0.04] p-6">
        <h2 className="font-serif text-xl text-amber-100">Interpretation engine</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-amber-50/85">
          {summary.signal.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>

      <footer className="mt-12 space-y-1 text-center text-xs text-zinc-600">
        <p>
          {isSample
            ? "Showing bundled sample data (data/gold-history.json)."
            : `Prices originally published by IdeaBeam · ${rows.length} trading days loaded.`}
        </p>
        <p>
          Not financial advice. Open source on{" "}
          <a
            href="https://github.com/lkmSasanga/analyse-gold-price-web"
            className="text-zinc-400 underline-offset-2 hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
          .
        </p>
      </footer>
    </main>
  );
}
