import { describe, expect, it } from "vitest";
import goldSample from "@/data/gold-history.json";
import { buildChartSeries, parseHistory, rsi, sma, summarize } from "./analytics";
import type { GoldDataFile, GoldDayRow, ParsedRow } from "./types";

function row(date: string, k24: number, k22 = Math.round(k24 * 0.92)): GoldDayRow {
  return {
    price_date: date,
    gold_ounce_lkr: null,
    k24_1g_lkr: String(k24),
    k24_8g_lkr: null,
    k22_1g_lkr: String(k22),
    k22_8g_lkr: String(k22 * 8),
  };
}

function series(prices: number[]): ParsedRow[] {
  const rows = prices.map((p, i) => {
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    return row(d, p);
  });
  return parseHistory(rows);
}

describe("parseHistory", () => {
  it("sorts by date, parses numbers with commas and derives missing 8g values", () => {
    const parsed = parseHistory([
      row("2026-01-02", 30000),
      { ...row("2026-01-01", 29000), k24_1g_lkr: "29,000" },
    ]);
    expect(parsed.map((r) => r.date)).toEqual(["2026-01-01", "2026-01-02"]);
    expect(parsed[0].k24).toBe(29000);
    expect(parsed[0].k24_8g).toBe(29000 * 8);
    expect(parsed[0].ounce).toBeNull();
  });

  it("skips rows without a valid 22K or 24K price", () => {
    const parsed = parseHistory([
      row("2026-01-01", 29000),
      { ...row("2026-01-02", 1), k22_1g_lkr: "" },
    ]);
    expect(parsed).toHaveLength(1);
  });
});

describe("sma", () => {
  it("is undefined until the window fills, then averages the window", () => {
    expect(sma([1, 2, 3, 4], 2)).toEqual([undefined, 1.5, 2.5, 3.5]);
  });
});

describe("rsi", () => {
  it("returns 100 for a series that only rises", () => {
    const out = rsi(
      Array.from({ length: 20 }, (_, i) => 100 + i),
      14,
    );
    expect(out[13]).toBeNull();
    expect(out[14]).toBe(100);
    expect(out.at(-1)).toBe(100);
  });

  it("stays between 0 and 100 for a mixed series", () => {
    const prices = [10, 11, 10.5, 12, 11, 13, 12.5, 12, 14, 13, 13.5, 15, 14, 13, 14.5, 16, 15];
    for (const v of rsi(prices, 14)) {
      if (v != null) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe("summarize", () => {
  it("throws on empty input", () => {
    expect(() => summarize([], "k24")).toThrow();
  });

  it("computes changes against the right look-back rows", () => {
    const prices = Array.from({ length: 40 }, (_, i) => 1000 + i * 10);
    const s = summarize(series(prices), "k24");
    expect(s.latest.k24).toBe(1390);
    expect(s.changes.d1).toBeCloseTo(((1390 - 1380) / 1380) * 100, 10);
    expect(s.changes.d7).toBeCloseTo(((1390 - 1320) / 1320) * 100, 10);
    expect(s.changes.d30).toBeCloseTo(((1390 - 1090) / 1090) * 100, 10);
    expect(s.maxDrawdownPct30).toBe(0);
  });

  it("flags a steady uptrend as stretched rather than a buy", () => {
    const prices = Array.from({ length: 40 }, (_, i) => 1000 + i * 10);
    const s = summarize(series(prices), "k24");
    expect(s.signal.label).not.toBe("cautious_buy");
    expect(s.signal.reasons.at(-1)).toMatch(/not financial advice/i);
  });

  it("measures drawdown from the trailing peak", () => {
    const prices = [...Array.from({ length: 29 }, () => 1000), 900];
    expect(summarize(series(prices), "k24").maxDrawdownPct30).toBeCloseTo(-10, 10);
  });

  it("handles a single row without throwing", () => {
    const s = summarize(series([1000]), "k22");
    expect(s.prev).toBeNull();
    expect(s.changes.d1).toBeNull();
  });
});

describe("buildChartSeries", () => {
  it("returns one point per row with the 22K/24K spread", () => {
    const rows = series([24000, 24000]);
    rows[1].k22 = 22000;
    const points = buildChartSeries(rows, "k24");
    expect(points).toHaveLength(2);
    expect(points[1].spreadPct).toBeCloseTo(0, 10);
  });

  it("works on the bundled sample data", () => {
    const rows = parseHistory((goldSample as GoldDataFile).history);
    expect(rows.length).toBeGreaterThan(30);
    const points = buildChartSeries(rows, "k22");
    expect(points.at(-1)?.sma30).toBeTypeOf("number");
    expect(points.at(-1)?.bbUpper).toBeGreaterThan(points.at(-1)?.bbLower ?? Infinity);
  });
});
