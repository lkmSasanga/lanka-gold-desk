"use client";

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
import type { ChartPoint, KaratFocus } from "@/lib/types";
import {
  chartAxisTick,
  chartGridStroke,
  chartInitialDimension,
  formatCompact,
  karatLabel,
  lkr,
  priceAxisDomain,
} from "./format";

function PriceTooltip({
  active,
  payload,
  focus,
}: {
  active?: boolean;
  payload?: readonly { payload?: ChartPoint }[];
  focus: KaratFocus;
}) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div className="rounded-lg border border-white/10 bg-zinc-950/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="font-medium text-zinc-200">{p.date}</p>
      <p className="mt-1 tabular-nums text-amber-200/90">
        {karatLabel(focus)} 1g: {lkr.format(p[focus])}
      </p>
      {(p.sma7 != null || p.sma30 != null) && (
        <p className="mt-1 text-zinc-400">
          SMA7 {p.sma7 != null ? lkr.format(p.sma7) : "—"} · SMA30{" "}
          {p.sma30 != null ? lkr.format(p.sma30) : "—"}
        </p>
      )}
      <p className="mt-1 text-zinc-500">22K vs pure ratio: {p.spreadPct.toFixed(2)}%</p>
    </div>
  );
}

export function PriceBandsChart({ data, focus }: { data: ChartPoint[]; focus: KaratFocus }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={chartInitialDimension}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke={chartGridStroke} vertical={false} />
        <XAxis dataKey="date" tick={chartAxisTick} tickMargin={8} minTickGap={24} />
        <YAxis
          tick={chartAxisTick}
          tickFormatter={formatCompact}
          width={48}
          domain={priceAxisDomain}
        />
        <Tooltip
          content={(props) => (
            <PriceTooltip
              active={props.active}
              payload={props.payload as readonly { payload?: ChartPoint }[] | undefined}
              focus={focus}
            />
          )}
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
          dataKey={focus}
          name={`${karatLabel(focus)} 1g`}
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
  );
}
