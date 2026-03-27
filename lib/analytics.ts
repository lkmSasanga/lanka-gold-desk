import type {
  AnalyticsSummary,
  ChartPoint,
  GoldDayRow,
  ParsedRow,
} from "./types";

function num(x: string | null | undefined): number | null {
  if (x == null || x === "") return null;
  const n = Number.parseFloat(String(x).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function parseHistory(rows: GoldDayRow[]): ParsedRow[] {
  const parsed: ParsedRow[] = [];
  for (const r of rows) {
    const k24 = num(r.k24_1g_lkr);
    const k22 = num(r.k22_1g_lkr);
    if (k24 == null || k22 == null) continue;
    const k24_8 = num(r.k24_8g_lkr) ?? k24 * 8;
    const k22_8 = num(r.k22_8g_lkr) ?? k22 * 8;
    const ounce = num(r.gold_ounce_lkr);
    parsed.push({
      date: r.price_date,
      k24,
      k22,
      k24_8g: k24_8,
      k22_8g: k22_8,
      ounce,
    });
  }
  parsed.sort((a, b) => a.date.localeCompare(b.date));
  return parsed;
}

export function sma(values: number[], window: number): (number | undefined)[] {
  const out: (number | undefined)[] = [];
  for (let i = 0; i < values.length; i++) {
    if (i + 1 < window) {
      out.push(undefined);
      continue;
    }
    let s = 0;
    for (let j = i - window + 1; j <= i; j++) s += values[j];
    out.push(s / window);
  }
  return out;
}

function pctChange(current: number, past: number | null): number | null {
  if (past == null || past === 0) return null;
  return ((current - past) / past) * 100;
}

function dailyReturns(prices: number[]): (number | null)[] {
  const r: (number | null)[] = [null];
  for (let i = 1; i < prices.length; i++) {
    const p0 = prices[i - 1];
    const p1 = prices[i];
    if (p0 === 0) r.push(null);
    else r.push((p1 - p0) / p0);
  }
  return r;
}

function rollingStd(values: (number | null)[], window: number): (number | null)[] {
  const out: (number | null)[] = [];
  const cleaned = values.map((v) => (v == null ? null : v));
  for (let i = 0; i < cleaned.length; i++) {
    if (i + 1 < window) {
      out.push(null);
      continue;
    }
    const slice = cleaned
      .slice(i - window + 1, i + 1)
      .filter((x): x is number => x != null);
    if (slice.length < window) {
      out.push(null);
      continue;
    }
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const v =
      slice.reduce((acc, x) => acc + (x - mean) ** 2, 0) / (slice.length - 1);
    out.push(Math.sqrt(v));
  }
  return out;
}

function maxDrawdownPct(prices: number[]): number | null {
  if (prices.length < 2) return null;
  let peak = prices[0];
  let maxDd = 0;
  for (const p of prices) {
    if (p > peak) peak = p;
    const dd = (p - peak) / peak;
    if (dd < maxDd) maxDd = dd;
  }
  return maxDd * 100;
}

export function rsi(prices: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = Array(prices.length).fill(null);
  if (prices.length < period + 1) return out;

  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const ch = prices[i] - prices[i - 1];
    if (ch >= 0) gains += ch;
    else losses -= ch;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;

  const pushRsi = (idx: number) => {
    if (avgLoss === 0) out[idx] = 100;
    else {
      const rs = avgGain / avgLoss;
      out[idx] = 100 - 100 / (1 + rs);
    }
  };
  pushRsi(period);

  for (let i = period + 1; i < prices.length; i++) {
    const ch = prices[i] - prices[i - 1];
    const g = ch > 0 ? ch : 0;
    const l = ch < 0 ? -ch : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    pushRsi(i);
  }
  return out;
}

function zScore(x: number, series: number[]): number | null {
  const window = series.length;
  if (window < 2) return null;
  const mean = series.reduce((a, b) => a + b, 0) / window;
  const v =
    series.reduce((acc, v0) => acc + (v0 - mean) ** 2, 0) / (window - 1);
  const sd = Math.sqrt(v);
  if (sd === 0) return null;
  return (x - mean) / sd;
}

function bollinger(
  prices: number[],
  window: number,
  k: number,
): { mid: (number | undefined)[]; upper: (number | undefined)[]; lower: (number | undefined)[] } {
  const mid = sma(prices, window);
  const upper: (number | undefined)[] = [];
  const lower: (number | undefined)[] = [];
  for (let i = 0; i < prices.length; i++) {
    const m = mid[i];
    if (m === undefined || i + 1 < window) {
      upper.push(undefined);
      lower.push(undefined);
      continue;
    }
    const slice = prices.slice(i - window + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / window;
    const variance =
      slice.reduce((acc, x) => acc + (x - mean) ** 2, 0) / (window - 1);
    const sd = Math.sqrt(variance);
    upper.push(m + k * sd);
    lower.push(m - k * sd);
  }
  return { mid, upper, lower };
}

function buildSignal(
  labelKt: "22K" | "24K",
  lastPrice: number,
  sma7: number | null,
  sma30: number | null,
  z30: number | null,
  rsiVal: number | null,
  posBands: AnalyticsSummary["positionVsBands"],
): AnalyticsSummary["signal"] {
  let score = 0;
  const reasons: string[] = [];

  if (sma7 != null && sma30 != null) {
    if (lastPrice > sma7 && sma7 > sma30) {
      score += 1;
      reasons.push(
        `${labelKt} is above 7D & 30D averages (short–medium uptrend).`,
      );
    } else if (lastPrice < sma7 && sma7 < sma30) {
      score -= 1;
      reasons.push(
        `${labelKt} is below 7D & 30D averages (short–medium downtrend).`,
      );
    } else {
      reasons.push("Moving averages are mixed; trend is unclear.");
    }
  }

  if (z30 != null) {
    if (z30 < -1) {
      score += 1;
      reasons.push("Price is depressed vs 30D average (z-score < −1).");
    } else if (z30 > 1) {
      score -= 1;
      reasons.push("Price is stretched vs 30D average (z-score > +1).");
    } else {
      reasons.push("Price is near its 30D average (not statistically extreme).");
    }
  }

  if (rsiVal != null) {
    if (rsiVal < 35) {
      score += 0.5;
      reasons.push("RSI(14) looks weak (possible exhaustion selling).");
    } else if (rsiVal > 65) {
      score -= 0.5;
      reasons.push("RSI(14) looks strong (crowded upside near term).");
    }
  }

  if (posBands === "below_lower") {
    score += 0.5;
    reasons.push("Price touched below lower Bollinger band (20D).");
  } else if (posBands === "above_upper") {
    score -= 0.5;
    reasons.push("Price touched above upper Bollinger band (20D).");
  }

  reasons.push(
    "This is not financial advice—use for research alongside your own judgement.",
  );

  let label: AnalyticsSummary["signal"]["label"] = "neutral";
  if (score >= 1.25) label = "cautious_buy";
  else if (score <= -1.25) label = "cautious_trim";

  return { label, score, reasons };
}

export function buildChartSeries(
  rows: ParsedRow[],
  focus: "k24" | "k22",
): ChartPoint[] {
  const prices = rows.map((r) => (focus === "k24" ? r.k24 : r.k22));
  const s7 = sma(prices, 7);
  const s30 = sma(prices, 30);
  const bb = bollinger(prices, 20, 2);

  return rows.map((r, i) => {
    const theoretical = r.k24 * (22 / 24);
    const spreadPct = theoretical !== 0 ? ((r.k22 - theoretical) / theoretical) * 100 : 0;
    return {
      ...r,
      sma7: s7[i],
      sma30: s30[i],
      bbUpper: bb.upper[i],
      bbLower: bb.lower[i],
      bbMid: bb.mid[i],
      spreadPct,
    };
  });
}

export function summarize(rows: ParsedRow[], focus: "k24" | "k22"): AnalyticsSummary {
  if (rows.length === 0) {
    throw new Error("No rows");
  }
  const prices = rows.map((r) => (focus === "k24" ? r.k24 : r.k22));
  const last = rows[rows.length - 1];
  const prev = rows.length > 1 ? rows[rows.length - 2] : null;

  const idx = (d: number) => Math.max(0, rows.length - 1 - d);
  const past7 = rows.length > 7 ? rows[idx(7)][focus === "k24" ? "k24" : "k22"] : null;
  const past30 = rows.length > 30 ? rows[idx(30)][focus === "k24" ? "k24" : "k22"] : null;

  const s7arr = sma(prices, 7);
  const s30arr = sma(prices, 30);
  const sma7 = s7arr[s7arr.length - 1] ?? null;
  const sma30 = s30arr[s30arr.length - 1] ?? null;

  const rets = dailyReturns(prices);
  const sd7 = rollingStd(rets as (number | null)[], 7);
  const sd30 = rollingStd(rets as (number | null)[], 30);
  const vol7 = sd7[sd7.length - 1];
  const vol30 = sd30[sd30.length - 1];

  const window30 = prices.slice(-30);
  const dd30 = maxDrawdownPct(window30);

  const z30 = zScore(
    focus === "k24" ? last.k24 : last.k22,
    rows.slice(-30).map((r) => (focus === "k24" ? r.k24 : r.k22)),
  );

  const rsiArr = rsi(prices, 14);
  const rsi14 = rsiArr[rsiArr.length - 1] ?? null;

  const theoretical = last.k24 * (22 / 24);
  const lastSpreadPct =
    theoretical !== 0 ? ((last.k22 - theoretical) / theoretical) * 100 : 0;
  const spreads = rows.slice(-30).map((r) => {
    const t = r.k24 * (22 / 24);
    return t !== 0 ? ((r.k22 - t) / t) * 100 : 0;
  });
  const mean30Spread =
    spreads.length > 0 ? spreads.reduce((a, b) => a + b, 0) / spreads.length : null;

  const bb = bollinger(prices, 20, 2);
  const i = prices.length - 1;
  const p = prices[i];
  const lo = bb.lower[i];
  const hi = bb.upper[i];
  let positionVsBands: AnalyticsSummary["positionVsBands"] = "between";
  if (lo != null && p < lo) positionVsBands = "below_lower";
  else if (hi != null && p > hi) positionVsBands = "above_upper";

  const signal = buildSignal(
    focus === "k24" ? "24K" : "22K",
    focus === "k24" ? last.k24 : last.k22,
    sma7,
    sma30,
    z30,
    rsi14,
    positionVsBands,
  );

  return {
    latest: last,
    prev,
    changes: {
      d1: pctChange(prices[prices.length - 1], prev ? prices[prices.length - 2] : null),
      d7: pctChange(prices[prices.length - 1], past7),
      d30: pctChange(prices[prices.length - 1], past30),
    },
    sma: { window7: sma7, window30: sma30 },
    volatility: {
      d7: vol7 != null ? vol7 * 100 : null,
      d30: vol30 != null ? vol30 * 100 : null,
    },
    maxDrawdownPct30: dd30,
    zScoreVs30: z30,
    rsi14,
    spread: { lastPct: lastSpreadPct, mean30Pct: mean30Spread },
    positionVsBands,
    signal,
  };
}
