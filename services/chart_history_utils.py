"""Shared OHLCV history & timeframe resampling utilities for chart endpoints.

Supports standard intervals from 1 minute (``1m``) up to years (``Y``):
``1m, 3m, 5m, 10m, 15m, 30m, 1h, 2h, 4h, D, W, M, Q, Y``.

If a broker adapter does not natively accept an interval (e.g. ``Q``/``Y`` or
derived intraday/calendar multiples), falls back to the appropriate base stream
(``1m`` for intraday, ``D`` for daily-and-above) and resamples bars in IST.
"""

from __future__ import annotations

import re
from datetime import datetime, timedelta
from typing import Any

import pytz

from services.history_service import get_history

IST = pytz.timezone("Asia/Kolkata")
IST_OFFSET_SECONDS = 19800

ALL_CHART_INTERVALS: tuple[str, ...] = (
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

# Lookback in trading days (intraday) or calendar days (D..Y).
CHART_INTERVAL_TRADING_DAYS: dict[str, int] = {
    "1m": 1,
    "3m": 2,
    "5m": 3,
    "10m": 5,
    "15m": 9,
    "30m": 15,
    "1h": 25,
    "2h": 40,
    "4h": 60,
    "D": 365,
    "W": 3 * 365,
    "M": 5 * 365,
    "Q": 10 * 365,
    "Y": 20 * 365,
}

_INTRADAY_SECONDS: dict[str, int] = {
    "1m": 60,
    "2m": 120,
    "3m": 180,
    "5m": 300,
    "10m": 600,
    "15m": 900,
    "20m": 1200,
    "30m": 1800,
    "1h": 3600,
    "2h": 7200,
    "3h": 10800,
    "4h": 14400,
}

_CALENDAR_INTERVALS = {"D", "W", "M", "Q", "Y"}


def normalize_chart_interval(raw: str | None, default: str = "1m") -> str:
    val = (raw or default).strip()
    if val in CHART_INTERVAL_TRADING_DAYS:
        return val
    return default


def _window_dates(interval: str, date_param: str | None) -> tuple[str, str, int | None]:
    if date_param and re.match(r"^\d{4}-\d{2}-\d{2}$", date_param):
        return date_param, date_param, 1

    today = datetime.now(IST).date()
    if interval in _CALENDAR_INTERVALS:
        cal_days = CHART_INTERVAL_TRADING_DAYS[interval]
        start = (today - timedelta(days=cal_days)).strftime("%Y-%m-%d")
        return start, today.strftime("%Y-%m-%d"), None

    keep_days = CHART_INTERVAL_TRADING_DAYS.get(interval, 1)
    # Calendar buffer to ensure enough trading sessions across weekends/holidays.
    buffer_days = keep_days * 2 + 5
    start = (today - timedelta(days=buffer_days)).strftime("%Y-%m-%d")
    return start, today.strftime("%Y-%m-%d"), keep_days


def _bucket_start_ist(ts: int, interval: str) -> int:
    """Return IST-shifted epoch seconds for the start of ``ts``'s bar bucket."""
    if interval in _INTRADAY_SECONDS:
        sec = _INTRADAY_SECONDS[interval]
        return ((ts + IST_OFFSET_SECONDS) // sec) * sec

    dt = datetime.fromtimestamp(ts, tz=pytz.utc).astimezone(IST)
    if interval == "D":
        start_dt = dt.replace(hour=0, minute=0, second=0, microsecond=0)
    elif interval == "W":
        monday = dt.date() - timedelta(days=dt.weekday())
        start_dt = IST.localize(datetime(monday.year, monday.month, monday.day))
    elif interval == "M":
        start_dt = IST.localize(datetime(dt.year, dt.month, 1))
    elif interval == "Q":
        q_month = ((dt.month - 1) // 3) * 3 + 1
        start_dt = IST.localize(datetime(dt.year, q_month, 1))
    elif interval == "Y":
        start_dt = IST.localize(datetime(dt.year, 1, 1))
    else:
        return ((ts + IST_OFFSET_SECONDS) // 60) * 60

    return int(start_dt.timestamp()) + IST_OFFSET_SECONDS


def resample_rows_to_candles(rows: list[dict[str, Any]], interval: str) -> list[dict[str, Any]]:
    """Convert raw broker OHLCV rows into sorted, IST-bucketed candles."""
    parsed: list[tuple[int, float, float, float, float, float]] = []
    for r in rows:
        ts_raw = r.get("timestamp")
        if ts_raw is None:
            continue
        try:
            ts = int(float(ts_raw))
            o = float(r.get("open", 0))
            h = float(r.get("high", 0))
            lo = float(r.get("low", 0))
            c = float(r.get("close", 0))
            v = float(r.get("volume", 0) or 0)
        except (TypeError, ValueError):
            continue
        parsed.append((ts, o, h, lo, c, v))

    if not parsed:
        return []

    parsed.sort(key=lambda x: x[0])

    buckets: dict[int, dict[str, Any]] = {}
    for ts, o, h, lo, c, v in parsed:
        b = _bucket_start_ist(ts, interval)
        existing = buckets.get(b)
        if existing is None:
            buckets[b] = {
                "time": b,
                "open": o,
                "high": h,
                "low": lo,
                "close": c,
                "volume": v,
            }
        else:
            existing["high"] = max(existing["high"], h)
            existing["low"] = min(existing["low"], lo)
            existing["close"] = c
            existing["volume"] += v

    return [buckets[k] for k in sorted(buckets)]


def fetch_chart_candles(
    *,
    symbol: str,
    exchange: str,
    interval: str,
    api_key: str,
    date_param: str | None = None,
) -> tuple[dict[str, Any], int]:
    """Fetch history for ``interval`` (1m..Y), resampling when broker lacks native support."""
    norm_interval = normalize_chart_interval(interval)
    start_date, end_date, keep_days = _window_dates(norm_interval, date_param)

    # Try native broker interval first unless it is Q/Y (brokers rarely map Q/Y directly).
    prefer_fallback = norm_interval in {"Q", "Y"}
    fallback_interval = "D" if norm_interval in _CALENDAR_INTERVALS else "1m"

    success = False
    response: Any = {}
    status_code = 500

    if not prefer_fallback:
        success, response, status_code = get_history(
            symbol=symbol,
            exchange=exchange,
            interval=norm_interval,
            start_date=start_date,
            end_date=end_date,
            api_key=api_key,
        )

    if (not success or prefer_fallback) and norm_interval != fallback_interval:
        success, response, status_code = get_history(
            symbol=symbol,
            exchange=exchange,
            interval=fallback_interval,
            start_date=start_date,
            end_date=end_date,
            api_key=api_key,
        )

    if not success:
        message = response.get("message") if isinstance(response, dict) else str(response)
        return {"status": "error", "message": message or "History fetch failed"}, status_code

    rows = response.get("data", []) if isinstance(response, dict) else []
    by_date: dict[str, list[dict[str, Any]]] = {}
    for r in rows:
        ts = r.get("timestamp")
        if ts is None:
            continue
        try:
            ts_int = int(float(ts))
        except (TypeError, ValueError):
            continue
        ist_dt = datetime.fromtimestamp(ts_int, tz=pytz.utc).astimezone(IST)
        by_date.setdefault(ist_dt.strftime("%Y-%m-%d"), []).append(r)

    if not by_date:
        return {
            "status": "success",
            "symbol": symbol,
            "exchange": exchange,
            "interval": norm_interval,
            "date": None,
            "candles": [],
        }, 200

    sorted_dates = sorted(by_date.keys())
    selected_dates = sorted_dates[-keep_days:] if keep_days is not None else sorted_dates
    latest_date = selected_dates[-1]
    selected_rows: list[dict[str, Any]] = []
    for dkey in selected_dates:
        selected_rows.extend(by_date[dkey])

    candles = resample_rows_to_candles(selected_rows, norm_interval)
    return {
        "status": "success",
        "symbol": symbol,
        "exchange": exchange,
        "interval": norm_interval,
        "date": latest_date,
        "candles": candles,
    }, 200
