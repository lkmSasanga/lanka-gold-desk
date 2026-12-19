"use client";

import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartPoint } from "@/lib/types";
import { chartAxisTick, chartGridStroke, chartInitialDimension } from "./format";

export function SpreadChart({ data }: { data: ChartPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={chartInitialDimension}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke={chartGridStroke} vertical={false} />
        <XAxis dataKey="date" tick={chartAxisTick} minTickGap={28} />
        <YAxis tick={chartAxisTick} tickFormatter={(v) => `${Number(v).toFixed(1)}%`} width={40} />
        <Tooltip
          formatter={(v) =>
            typeof v === "number" ? [`${v.toFixed(2)}%`, "Spread"] : ["—", "Spread"]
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
  );
}
