import type { ReactNode } from "react";

type StatProps = {
  label: string;
  value: ReactNode;
  hint?: string;
};

export function Stat({ label, value, hint }: StatProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums tracking-tight text-zinc-50">{value}</p>
      {hint ? <p className="mt-1 text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}
