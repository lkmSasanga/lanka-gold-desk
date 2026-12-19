from decimal import Decimal
from pathlib import Path

import pytest

import scrape_ideabeam as s

FIXTURE = Path(__file__).with_name("fixture_ideabeam.html").read_text(encoding="utf-8")


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Rs. 40,200.00", Decimal("40200.00")),
        ("Rs.\xa01,250,000", Decimal("1250000")),
        ("Rs. 36850", Decimal("36850")),
        ("n/a", None),
        ("", None),
    ],
)
def test_parse_rs(text, expected):
    assert s.parse_rs(text) == expected


def test_parse_page_merges_summary_row_for_as_of_date():
    data = s.parse_page(FIXTURE)

    assert data["as_of_date"] == "2026-12-18"
    dates = [r["price_date"] for r in data["history"]]
    # Newest first; invalid rows skipped; today's row added from the summary table.
    assert dates == ["2026-12-18", "2026-12-17", "2026-12-16"]
    assert data["row_count"] == 3

    today = data["history"][0]
    assert today["k24_1g_lkr"] == Decimal("40200.00")
    assert today["k24_8g_lkr"] == Decimal("321500.00")  # official 8g value from summary
    assert today["k22_8g_lkr"] == Decimal("294800.00")
    assert today["gold_ounce_lkr"] == Decimal("1250000.00")


def test_history_rows_derive_24k_8g():
    data = s.parse_page(FIXTURE)
    row = next(r for r in data["history"] if r["price_date"] == "2026-12-17")
    assert row["k24_8g_lkr"] == Decimal("40000.00") * 8


def test_missing_tables_raise_value_error():
    with pytest.raises(ValueError):
        s.parse_page("<html><body>No tables here</body></html>")


def test_supabase_rows_keep_exact_decimals():
    data = s.parse_page(FIXTURE)
    rows = s.history_to_supabase_rows(data["history"])
    assert rows[0]["k24_1g_lkr"] == "40200.00"
    assert rows[0]["source"] == "ideabeam"
    assert {r["price_date"] for r in rows} == {"2026-12-18", "2026-12-17", "2026-12-16"}


def test_credentials_prefer_service_role(monkeypatch):
    monkeypatch.setattr(s, "load_dotenv", lambda *_a, **_k: None)
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service")
    monkeypatch.setenv("SUPABASE_ANON_KEY", "anon")
    assert s._supabase_credentials() == ("https://example.supabase.co", "service")


def test_credentials_missing(monkeypatch):
    monkeypatch.setattr(s, "load_dotenv", lambda *_a, **_k: None)
    for k in ("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ANON_KEY"):
        monkeypatch.delenv(k, raising=False)
    with pytest.raises(ValueError):
        s._supabase_credentials()
