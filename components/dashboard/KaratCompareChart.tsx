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
import type { ChartPoint } from "@/lib/types";
import {
  chartAxisTick,
  chartGridStroke,
  chartInitialDimension,
  formatCompact,
  lkr,
  priceAxisDomain,
} from "./format";

export function KaratCompareChart({ data }: { data: ChartPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={chartInitialDimension}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke={chartGridStroke} vertical={false} />
        <XAxis dataKey="date" tick={chartAxisTick} minTickGap={28} />
        <YAxis
          tick={chartAxisTick}
          tickFormatter={formatCompact}
          width={48}
          domain={priceAxisDomain}
        />
        <Tooltip
          content={({ active, payload }) => {
            const p = active ? (payload?.[0]?.payload as ChartPoint | undefined) : undefined;
            if (!p) return null;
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
        <Line
          type="monotone"
          dataKey="k24"
          name="24K 1g"
          stroke="#e4c35a"
          dot={false}
          strokeWidth={2}
        />
        <Line
          type="monotone"
          dataKey="k22"
          name="22K 1g"
          stroke="#c96b3c"
          dot={false}
          strokeWidth={2}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
