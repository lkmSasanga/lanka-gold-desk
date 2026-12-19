#!/usr/bin/env python3
"""
Fetch Sri Lankan 22K / 24K gold rates from IdeaBeam's public page.

The page embeds roughly the last 50 trading days in its HTML; there is no paginated API,
so long history accumulates by running this script daily (for example from the
"Scrape gold prices" GitHub Actions workflow).

Usage:
    python scrape_ideabeam.py            # scrape and print a summary
    python scrape_ideabeam.py --json     # also print every parsed row as JSON
    python scrape_ideabeam.py --sync     # upsert rows into Supabase (needs script/.env)

Please respect IdeaBeam's terms of use and keep requests infrequent (once a day is plenty).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import asdict, dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

import requests
from bs4 import BeautifulSoup
from dotenv import load_dotenv

_SCRIPT_DIR = Path(__file__).resolve().parent

IDEABEAM_URL = "https://www.ideabeam.com/finance/rates/goldprice.php"
SOURCE = "ideabeam"
TABLE = "gold_prices_lk"
USER_AGENT = "analyse-gold-price/1.0 (+https://github.com/lkmSasanga/analyse-gold-price-web)"

RS_RE = re.compile(r"Rs\.\s*([\d,]+(?:\.\d+)?)")
UPDATED_ON_RE = re.compile(
    r"Updated\s+On:\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})",
    re.IGNORECASE,
)


def parse_rs(text: str) -> Decimal | None:
    m = RS_RE.search(text.replace("\xa0", " "))
    if not m:
        return None
    raw = m.group(1).replace(",", "")
    try:
        return Decimal(raw)
    except InvalidOperation:
        return None


@dataclass
class DayRow:
    price_date: str  # YYYY-MM-DD
    gold_ounce_lkr: Decimal | None
    k24_1g_lkr: Decimal
    k24_8g_lkr: Decimal | None
    k22_1g_lkr: Decimal
    k22_8g_lkr: Decimal


def _decimal_to_json(obj: Any) -> Any:
    if isinstance(obj, Decimal):
        return str(obj)
    raise TypeError


def fetch_html(url: str = IDEABEAM_URL, timeout: float = 30.0) -> str:
    r = requests.get(
        url,
        timeout=timeout,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml",
        },
    )
    r.raise_for_status()
    return r.text


def parse_summary_table(soup: BeautifulSoup) -> dict[str, Decimal | None]:
    """Parse the first striped table (today's units). Keys match row labels."""
    first = soup.select_one("table.table.table-striped.table-bordered:not(.datatable)")
    if not first:
        raise ValueError("Could not find summary gold table")
    out: dict[str, Decimal | None] = {}
    for tr in first.select("tbody tr"):
        cells = tr.find_all(["td", "th"])
        if len(cells) < 2:
            continue
        label = cells[0].get_text(" ", strip=True)
        val = parse_rs(cells[1].get_text(" ", strip=True))
        out[label] = val
    return out


def parse_updated_on_date(soup: BeautifulSoup) -> date | None:
    for span in soup.find_all("span"):
        text = span.get_text(" ", strip=True)
        m = UPDATED_ON_RE.search(text)
        if not m:
            continue
        d, month_name, y = m.group(1), m.group(2), m.group(3)
        try:
            return datetime.strptime(f"{d} {month_name} {y}", "%d %B %Y").date()
        except ValueError:
            return None
    return None


def row_from_summary(summary: dict[str, Decimal | None], as_of: date) -> DayRow | None:
    ounce = summary.get("Gold Ounce")
    k24_1g = None
    k24_8g = None
    k22_1g = None
    k22_8g = None
    for k, v in summary.items():
        if v is None:
            continue
        if k == "24 Carat 1 Gram":
            k24_1g = v
        elif "24 Carat" in k and "8 Gram" in k:
            k24_8g = v
        elif k == "22 Carat 1 Gram":
            k22_1g = v
        elif "22 Carat" in k and "8 Gram" in k:
            k22_8g = v
    if k24_1g is None or k22_1g is None or k22_8g is None:
        return None
    if k24_8g is None:
        k24_8g = k24_1g * 8
    return DayRow(
        price_date=as_of.isoformat(),
        gold_ounce_lkr=ounce,
        k24_1g_lkr=k24_1g,
        k24_8g_lkr=k24_8g,
        k22_1g_lkr=k22_1g,
        k22_8g_lkr=k22_8g,
    )


def parse_history_rows(soup: BeautifulSoup) -> list[DayRow]:
    table = soup.select_one("table.table.table-striped.table-bordered.datatable")
    if not table:
        raise ValueError("Could not find history datatable")

    rows: list[DayRow] = []
    for tr in table.select("tbody tr"):
        cells = tr.find_all(["td", "th"])
        if len(cells) < 5:
            continue
        date_text = cells[0].get_text(strip=True)
        if not re.match(r"\d{4}-\d{2}-\d{2}", date_text):
            continue

        ounce = parse_rs(cells[1].get_text(" ", strip=True))
        k24_1g = parse_rs(cells[2].get_text(" ", strip=True))
        k22_1g = parse_rs(cells[3].get_text(" ", strip=True))
        k22_8g = parse_rs(cells[4].get_text(" ", strip=True))

        if k24_1g is None or k22_1g is None or k22_8g is None:
            continue

        k24_8g = k24_1g * 8

        rows.append(
            DayRow(
                price_date=date_text,
                gold_ounce_lkr=ounce,
                k24_1g_lkr=k24_1g,
                k24_8g_lkr=k24_8g,
                k22_1g_lkr=k22_1g,
                k22_8g_lkr=k22_8g,
            )
        )
    return rows


def merge_today_from_summary(
    history: list[DayRow],
    summary: dict[str, Decimal | None],
    as_of: date | None,
) -> list[DayRow]:
    """Prefer official 24K 8g from summary for the as-of day; add summary row if history lags."""
    k24_8: Decimal | None = None
    for k, v in summary.items():
        if v is not None and "24 Carat" in k and "8 Gram" in k:
            k24_8 = v
            break

    by_date = {r.price_date: r for r in history}

    if as_of is not None:
        iso = as_of.isoformat()
        summary_row = row_from_summary(summary, as_of)
        if summary_row is not None and iso not in by_date:
            by_date[iso] = summary_row
        if iso in by_date and k24_8 is not None:
            r = by_date[iso]
            by_date[iso] = DayRow(
                price_date=r.price_date,
                gold_ounce_lkr=r.gold_ounce_lkr,
                k24_1g_lkr=r.k24_1g_lkr,
                k24_8g_lkr=k24_8,
                k22_1g_lkr=r.k22_1g_lkr,
                k22_8g_lkr=r.k22_8g_lkr,
            )
    elif by_date and k24_8 is not None:
        latest_iso = max(by_date.keys())
        r = by_date[latest_iso]
        by_date[latest_iso] = DayRow(
            price_date=r.price_date,
            gold_ounce_lkr=r.gold_ounce_lkr,
            k24_1g_lkr=r.k24_1g_lkr,
            k24_8g_lkr=k24_8,
            k22_1g_lkr=r.k22_1g_lkr,
            k22_8g_lkr=r.k22_8g_lkr,
        )

    return sorted(by_date.values(), key=lambda r: r.price_date, reverse=True)


def parse_page(html: str, url: str = IDEABEAM_URL) -> dict[str, Any]:
    """Parse an IdeaBeam gold price page. Pure function: no network access."""
    soup = BeautifulSoup(html, "html.parser")
    summary = parse_summary_table(soup)
    as_of = parse_updated_on_date(soup)
    history = parse_history_rows(soup)
    history = merge_today_from_summary(history, summary, as_of)

    return {
        "url": url,
        "summary_labels_sample": list(summary.keys())[:12],
        "as_of_date": as_of.isoformat() if as_of else None,
        "row_count": len(history),
        "history": [asdict(r) for r in history],
    }


def scrape(url: str = IDEABEAM_URL) -> dict[str, Any]:
    """Download and parse the IdeaBeam page."""
    return parse_page(fetch_html(url), url=url)


def _to_sql_numeric(v: Any) -> str | None:
    """Send numerics as strings so Postgres `numeric` keeps exact decimal values."""
    if v is None:
        return None
    return str(v)


def history_to_supabase_rows(history: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for h in history:
        rows.append(
            {
                "price_date": h["price_date"],
                "gold_ounce_lkr": _to_sql_numeric(h.get("gold_ounce_lkr")),
                "k24_1g_lkr": _to_sql_numeric(h["k24_1g_lkr"]),
                "k24_8g_lkr": _to_sql_numeric(h.get("k24_8g_lkr")),
                "k22_1g_lkr": _to_sql_numeric(h["k22_1g_lkr"]),
                "k22_8g_lkr": _to_sql_numeric(h["k22_8g_lkr"]),
                "source": SOURCE,
            }
        )
    return rows


def _supabase_credentials() -> tuple[str, str]:
    """Read Supabase credentials from the environment or script/.env."""
    load_dotenv(_SCRIPT_DIR / ".env")
    url = os.environ.get("SUPABASE_URL", "").strip()
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not key and os.environ.get("SUPABASE_ANON_KEY", "").strip():
        # Backwards compatibility with older setups. Only works if the database still
        # allows anonymous writes, which sql/002_rls_public_read.sql removes.
        print(
            "Warning: SUPABASE_ANON_KEY is deprecated for syncing; "
            "set SUPABASE_SERVICE_ROLE_KEY instead.",
            file=sys.stderr,
        )
        key = os.environ["SUPABASE_ANON_KEY"].strip()
    if not url or not key:
        raise ValueError(
            "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY "
            "(environment variables or script/.env; see script/.env.example)."
        )
    return url, key


def upsert_supabase(history: list[dict[str, Any]]) -> None:
    url, key = _supabase_credentials()

    try:
        from supabase import create_client
    except ImportError as e:
        raise ImportError("Install supabase: pip install -r script/requirements.txt") from e

    rows = history_to_supabase_rows(history)
    client = create_client(url, key)
    client.table(TABLE).upsert(rows, on_conflict="source,price_date").execute()


def main() -> None:
    parser = argparse.ArgumentParser(description="Scrape IdeaBeam LK gold prices (22K/24K)")
    parser.add_argument("--json", action="store_true", help="Print full JSON to stdout")
    parser.add_argument(
        "--sync",
        action="store_true",
        help="Upsert scraped rows into Supabase (needs SUPABASE_SERVICE_ROLE_KEY)",
    )
    parser.add_argument("--url", default=IDEABEAM_URL)
    args = parser.parse_args()

    try:
        data = scrape(url=args.url)
    except requests.RequestException as e:
        print(f"HTTP error: {e}", file=sys.stderr)
        sys.exit(1)
    except (ValueError, KeyError) as e:
        print(f"Parse error: {e}", file=sys.stderr)
        sys.exit(2)

    print(f"OK: {data['row_count']} days parsed from {data['url']}")
    if data["history"]:
        newest = max(data["history"], key=lambda r: r["price_date"])
        oldest = min(data["history"], key=lambda r: r["price_date"])
        print(f"Date range: {oldest['price_date']} .. {newest['price_date']}")
        print(
            f"Latest 24K 1g={newest['k24_1g_lkr']} 22K 1g={newest['k22_1g_lkr']} "
            f"22K 8g={newest['k22_8g_lkr']}"
        )

    if args.json:
        print(json.dumps(data, indent=2, default=_decimal_to_json))

    if args.sync:
        try:
            upsert_supabase(data["history"])
        except Exception as e:  # noqa: BLE001 - report any client/API error cleanly
            print(f"Supabase sync failed: {e}", file=sys.stderr)
            sys.exit(3)
        print(f"Supabase: upserted {data['row_count']} row(s) (on conflict: source, price_date).")


if __name__ == "__main__":
    main()
