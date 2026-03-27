"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import type { AnalyticsSummary, ChartPoint, GoldDataFile } from "@/lib/types";
import {
  buildChartSeries,
  parseHistory,
  summarize,
} from "@/lib/analytics";
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const lkr = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  maximumFractionDigits: 0,
});

function fmtPct(n: number | null | undefined, digits = 2) {
  if (n == null || Number.isNaN(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(digits)}%`;
}

function SignalPill({ summary }: { summary: AnalyticsSummary }) {
  const { label, score } = summary.signal;
  const cls =
    label === "cautious_buy"
      ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
      : label === "cautious_trim"
        ? "bg-rose-500/15 text-rose-200 ring-rose-500/35"
        : "bg-zinc-500/15 text-zinc-200 ring-zinc-500/30";
  const title =
    label === "cautious_buy"
      ? "Lean constructive"
      : label === "cautious_trim"
        ? "Lean cautious"
        : "Neutral / wait for clarity";
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ring-1 ${cls}`}
    >
      <span>{title}</span>
      <span className="tabular-nums text-xs opacity-80">
        score {score.toFixed(2)}
      </span>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold tabular-nums tracking-tight text-zinc-50">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

const chartTooltip = ({
  active,
  payload,
  focusKey,
}: {
  active?: boolean;
  payload?: readonly { payload?: ChartPoint }[];
  focusKey: "k24" | "k22";
}) => {
  if (!active || !payload?.[0]) return null;
  const p = payload[0].payload;
  if (!p) return null;
  const price = focusKey === "k24" ? p.k24 : p.k22;
  return (
    <div className="rounded-lg border border-white/10 bg-zinc-950/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="font-medium text-zinc-200">{p.date}</p>
      <p className="mt-1 tabular-nums text-amber-200/90">
        {focusKey === "k24" ? "24K" : "22K"} 1g: {lkr.format(price)}
      </p>
      {(p.sma7 != null || p.sma30 != null) && (
        <p className="mt-1 text-zinc-400">
          SMA7 {p.sma7 != null ? lkr.format(p.sma7) : "—"} · SMA30{" "}
          {p.sma30 != null ? lkr.format(p.sma30) : "—"}
        </p>
      )}
      <p className="mt-1 text-zinc-500">
        22K vs pure ratio: {p.spreadPct.toFixed(2)}%
      </p>
    </div>
  );
};

export function GoldDashboard({ data }: { data: GoldDataFile }) {
  const [focus, setFocus] = useState<"k24" | "k22">("k24");
  const rows = useMemo(() => parseHistory(data.history), [data.history]);
  const chart = useMemo(() => {
    if (rows.length === 0) return [];
    return buildChartSeries(rows, focus);
  }, [rows, focus]);
  const summary = useMemo((): AnalyticsSummary | null => {
    if (rows.length === 0) return null;
    return summarize(rows, focus);
  }, [rows, focus]);

  if (rows.length === 0 || summary == null) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center px-4 py-20 text-center">
        <h1 className="font-serif text-3xl text-zinc-100">No price rows yet</h1>
        <p className="mt-4 text-zinc-400">
          The database returned no rows for{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5 text-sm text-amber-200/90">
            public.gold_prices_lk
          </code>
          . Run your scraper / ETL, or unset{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5 text-sm">DATABASE_URL</code> to
          use the bundled sample JSON in development.
        </p>
        {data.meta.sourceNote ? (
          <p className="mt-6 text-sm text-zinc-500">{data.meta.sourceNote}</p>
        ) : null}
      </div>
    );
  }

  const last = summary.latest;
  const price1g = focus === "k24" ? last.k24 : last.k22;
  const price8g = focus === "k24" ? last.k24_8g : last.k22_8g;

  const tone = (n: number | null) =>
    n == null ? "text-zinc-400" : n >= 0 ? "text-emerald-400" : "text-rose-400";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6 lg:px-8">
      <header className="border-b border-white/10 pb-8">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-amber-500/80">
          Sri Lanka · {data.meta.currency}
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-zinc-50 sm:text-5xl">
          Gold desk
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-400">
          {data.meta.sourceNote ?? "Retail 22K & 24K quotes in LKR. Research only."}{" "}
          Use moving averages, volatility, and band position to think about timing—not
          as trading advice.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full bg-zinc-900/80 p-1 ring-1 ring-white/10">
            {(["k24", "k22"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFocus(k)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  focus === k
                    ? "bg-amber-500/20 text-amber-100 shadow-inner"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {k === "k24" ? "24K analytics" : "22K analytics"}
              </button>
            ))}
          </div>
          <SignalPill summary={summary} />
        </div>
      </header>

      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={`${focus === "k24" ? "24K" : "22K"} · 1 gram (latest)`}
          value={lkr.format(price1g)}
          hint={`As of ${last.date}`}
        />
        <Stat
          label={`${focus === "k24" ? "24K" : "22K"} · 8 gram`}
          value={lkr.format(price8g)}
        />
        <Stat
          label="Daily · 7D · 30D change"
          value={
            <span className="inline-flex flex-wrap gap-x-2 gap-y-1">
              <span className={tone(summary.changes.d1)}>
                {fmtPct(summary.changes.d1)}
              </span>
              <span className="text-zinc-600">·</span>
              <span className={tone(summary.changes.d7)}>
                {fmtPct(summary.changes.d7)}
              </span>
              <span className="text-zinc-600">·</span>
              <span className={tone(summary.changes.d30)}>
                {fmtPct(summary.changes.d30)}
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

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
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
              ? `${fmtPct(summary.volatility.d7, 3)} (7D) · ${fmtPct(summary.volatility.d30, 3)} (30D)`
              : "—"
          }
          hint="Rolling stdev of 1-day % changes"
        />
        <Stat
          label="30D max drawdown · Z vs 30D · RSI(14)"
          value={
            <>
              <span className="text-rose-300">
                {summary.maxDrawdownPct30 != null
                  ? `${summary.maxDrawdownPct30.toFixed(2)}%`
                  : "—"}
              </span>
              <span className="text-zinc-600"> · </span>
              <span>
                {summary.zScoreVs30 != null
                  ? summary.zScoreVs30.toFixed(2)
                  : "—"}
              </span>
              <span className="text-zinc-600"> · </span>
              <span>
                {summary.rsi14 != null ? summary.rsi14.toFixed(1) : "—"}
              </span>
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
              {focus === "k24" ? "24K" : "22K"} 1g with SMA7, SMA30, and 20D
              Bollinger (±2σ)
            </p>
          </div>
          <p className="text-xs text-zinc-600">
            Band position:{" "}
            <span className="text-zinc-400">
              {summary.positionVsBands.replace("_", " ")}
            </span>
          </p>
        </div>
        <div className="mt-6 h-[340px] min-h-[200px] min-w-0 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 6" stroke="#27272a" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: "#71717a", fontSize: 11 }}
                tickMargin={8}
                minTickGap={24}
              />
              <YAxis
                tick={{ fill: "#71717a", fontSize: 11 }}
                tickFormatter={(v) =>
                  new Intl.NumberFormat("en-LK", {
                    notation: "compact",
                    maximumFractionDigits: 1,
                  }).format(v as number)
                }
                width={48}
              />
              <Tooltip
                content={(props) =>
                  chartTooltip({
                    active: props.active,
                    payload: props.payload as readonly { payload?: ChartPoint }[] | undefined,
                    focusKey: focus,
                  })
                }
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="bbUpper"
                name="BB upper"
                stroke="#52525b"
                strokeDasharray="3 4"
                strokeWidth={1}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="bbLower"
                name="BB lower"
                stroke="#52525b"
                strokeDasharray="3 4"
                strokeWidth={1}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey={focus === "k24" ? "k24" : "k22"}
                name={focus === "k24" ? "24K 1g" : "22K 1g"}
                stroke="#e4c35a"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="sma7"
                name="SMA7"
                stroke="#94a3b8"
                strokeWidth={1.2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="sma30"
                name="SMA30"
                stroke="#64748b"
                strokeDasharray="4 4"
                strokeWidth={1.2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="bbMid"
                name="BB mid"
                stroke="#52525b"
                strokeDasharray="2 4"
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
          <h2 className="font-serif text-xl text-zinc-100">22K vs 24K</h2>
          <p className="text-sm text-zinc-500">
            Both karats (1g) to see the wedge between jewellery and pure pricing.
          </p>
          <div className="mt-4 h-[280px] min-h-[200px] min-w-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="#27272a" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#71717a", fontSize: 11 }} minTickGap={28} />
                <YAxis
                  tick={{ fill: "#71717a", fontSize: 11 }}
                  tickFormatter={(v) =>
                    new Intl.NumberFormat("en-LK", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(v as number)
                  }
                  width={48}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.[0]) return null;
                    const p = payload[0].payload as ChartPoint;
                    return (
                      <div className="rounded-lg border border-white/10 bg-zinc-950/95 px-3 py-2 text-xs shadow-xl">
                        <p className="text-zinc-200">{p.date}</p>
                        <p className="text-amber-200/90">24K: {lkr.format(p.k24)}</p>
                        <p className="text-orange-200/90">22K: {lkr.format(p.k22)}</p>
                      </div>
                    );
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="k24" name="24K 1g" stroke="#e4c35a" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="k22" name="22K 1g" stroke="#c96b3c" dot={false} strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
          <h2 className="font-serif text-xl text-zinc-100">Karat basis slippage</h2>
          <p className="text-sm text-zinc-500">
            How far 22K trades vs a theoretical{" "}
            <span className="text-zinc-400">22÷24</span> fair blend of spot 24K—useful
            for judging retailer premia.
          </p>
          <div className="mt-4 h-[280px] min-h-[200px] min-w-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="#27272a" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#71717a", fontSize: 11 }} minTickGap={28} />
                <YAxis
                  tick={{ fill: "#71717a", fontSize: 11 }}
                  tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                  width={40}
                />
                <Tooltip
                  formatter={(v) =>
                    typeof v === "number"
                      ? [`${v.toFixed(2)}%`, "Spread"]
                      : ["—", "Spread"]
                  }
                  labelFormatter={(l) => String(l)}
                  contentStyle={{
                    background: "#09090b",
                    border: "1px solid #27272a",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="spreadPct"
                  name="% vs theoretical"
                  stroke="#a78bfa"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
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

      <footer className="mt-12 text-center text-xs text-zinc-600">
        Data file: <code className="text-zinc-500">data/gold-history.json</code> · Replace
        with <code className="text-zinc-500">scrape_ideabeam.py --json</code> output when
        automating.
      </footer>
    </div>
  );
}
