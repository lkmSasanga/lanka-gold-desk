export type GoldDayRow = {
  price_date: string;
  gold_ounce_lkr: string | null;
  k24_1g_lkr: string;
  k24_8g_lkr: string | null;
  k22_1g_lkr: string;
  k22_8g_lkr: string;
};

export type GoldDataFile = {
  meta: {
    currency: string;
    locale: string;
    sourceNote?: string;
    units?: Record<string, string>;
    generatedAt?: string;
  };
  history: GoldDayRow[];
};

export type ParsedRow = {
  date: string;
  k24: number;
  k22: number;
  k24_8g: number;
  k22_8g: number;
  ounce: number | null;
};

export type ChartPoint = ParsedRow & {
  sma7?: number;
  sma30?: number;
  bbUpper?: number;
  bbLower?: number;
  bbMid?: number;
  spreadPct: number;
};

export type AnalyticsSummary = {
  latest: ParsedRow;
  prev: ParsedRow | null;
  changes: {
    d1: number | null;
    d7: number | null;
    d30: number | null;
  };
  sma: { window7: number | null; window30: number | null };
  volatility: { d7: number | null; d30: number | null };
  maxDrawdownPct30: number | null;
  zScoreVs30: number | null;
  rsi14: number | null;
  spread: { lastPct: number; mean30Pct: number | null };
  positionVsBands: "below_lower" | "between" | "above_upper";
  signal: {
    label: "cautious_buy" | "neutral" | "cautious_trim";
    score: number;
    reasons: string[];
  };
};
