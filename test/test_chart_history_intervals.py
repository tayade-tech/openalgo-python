from datetime import datetime
from unittest.mock import patch

import pytz

from services.chart_history_utils import (
    ALL_CHART_INTERVALS,
    IST,
    fetch_chart_candles,
    resample_rows_to_candles,
)


def _ts(year: int, month: int, day: int, hour: int = 9, minute: int = 15) -> int:
    return int(IST.localize(datetime(year, month, day, hour, minute, 0)).astimezone(pytz.utc).timestamp())


def test_resample_intraday_and_calendar_bars_to_years():
    rows = [
        {"timestamp": _ts(2025, 1, 15, 9, 15), "open": 100, "high": 105, "low": 98, "close": 102, "volume": 10},
        {"timestamp": _ts(2025, 2, 10, 9, 15), "open": 103, "high": 112, "low": 101, "close": 110, "volume": 20},
        {"timestamp": _ts(2025, 4, 5, 9, 15), "open": 111, "high": 118, "low": 109, "close": 115, "volume": 30},
        {"timestamp": _ts(2026, 1, 12, 9, 15), "open": 116, "high": 125, "low": 114, "close": 120, "volume": 40},
    ]

    q_bars = resample_rows_to_candles(rows, "Q")
    assert len(q_bars) == 3  # 2025-Q1, 2025-Q2, 2026-Q1
    assert q_bars[0]["open"] == 100
    assert q_bars[0]["high"] == 112
    assert q_bars[0]["low"] == 98
    assert q_bars[0]["close"] == 110
    assert q_bars[0]["volume"] == 30

    y_bars = resample_rows_to_candles(rows, "Y")
    assert len(y_bars) == 2  # 2025 and 2026
    assert y_bars[0]["open"] == 100
    assert y_bars[0]["high"] == 118
    assert y_bars[0]["low"] == 98
    assert y_bars[0]["close"] == 115
    assert y_bars[0]["volume"] == 60
    assert y_bars[1]["close"] == 120


def test_fetch_chart_candles_falls_back_to_daily_for_years_and_1m_for_hours():
    assert ALL_CHART_INTERVALS == (
        "1m",
        "3m",
        "5m",
        "10m",
        "15m",
        "30m",
        "1h",
        "2h",
        "4h",
        "D",
        "W",
        "M",
        "Q",
        "Y",
    )

    sample_daily = [
        {"timestamp": _ts(2024, 6, 1), "open": 50, "high": 60, "low": 45, "close": 58, "volume": 100},
        {"timestamp": _ts(2025, 6, 1), "open": 58, "high": 70, "low": 55, "close": 68, "volume": 150},
    ]

    with patch("services.chart_history_utils.get_history") as mock_hist:
        mock_hist.return_value = (True, {"status": "success", "data": sample_daily}, 200)
        payload, code = fetch_chart_candles(
            symbol="NIFTY", exchange="NSE_INDEX", interval="Y", api_key="key"
        )
        assert code == 200
        assert payload["interval"] == "Y"
        assert len(payload["candles"]) == 2
        assert mock_hist.call_args.kwargs["interval"] == "D"
