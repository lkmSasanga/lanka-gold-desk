import type { KaratFocus } from "@/lib/types";

export const lkr = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  maximumFractionDigits: 0,
});

const compact = new Intl.NumberFormat("en-LK", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCompact(v: unknown): string {
  return compact.format(Number(v));
}

export function formatPct(n: number | null | undefined, digits = 2): string {
  if (n == null || Number.isNaN(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(digits)}%`;
}

export function karatLabel(focus: KaratFocus): "24K" | "22K" {
  return focus === "k24" ? "24K" : "22K";
}

/** Tailwind text colour for a signed change. */
export function changeTone(n: number | null): string {
  if (n == null) return "text-zinc-400";
  return n >= 0 ? "text-emerald-400" : "text-rose-400";
}

export const chartAxisTick = { fill: "#71717a", fontSize: 11 } as const;
export const chartGridStroke = "#27272a";

/** Size used for the server render, before ResponsiveContainer measures the real box. */
export const chartInitialDimension = { width: 800, height: 300 } as const;
