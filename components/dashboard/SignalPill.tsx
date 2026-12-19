import type { AnalyticsSummary } from "@/lib/types";

const STYLES: Record<AnalyticsSummary["signal"]["label"], { cls: string; title: string }> = {
  cautious_buy: {
    cls: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
    title: "Lean constructive",
  },
  cautious_trim: {
    cls: "bg-rose-500/15 text-rose-200 ring-rose-500/35",
    title: "Lean cautious",
  },
  neutral: {
    cls: "bg-zinc-500/15 text-zinc-200 ring-zinc-500/30",
    title: "Neutral / wait for clarity",
  },
};

export function SignalPill({ signal }: { signal: AnalyticsSummary["signal"] }) {
  const { cls, title } = STYLES[signal.label];
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ring-1 ${cls}`}
    >
      <span>{title}</span>
      <span className="text-xs tabular-nums opacity-80">score {signal.score.toFixed(2)}</span>
    </div>
  );
}
