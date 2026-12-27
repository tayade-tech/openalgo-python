"""
Backend API for the standalone chart test page (DEV / TESTING ONLY).

The page itself is a React route (`/chart/test`, served by react_app.py / the
React SPA). This blueprint only exposes the one piece of data the React page
needs that no existing endpoint provides: 1-minute candles for the most recent
trading day.

The React page reuses existing infrastructure for everything else:
  - symbol search        -> /search/api/search
  - websocket streaming  -> useMarketData() hook (shared MarketDataManager),
                            which authenticates via /api/websocket/config and
                            /api/websocket/apikey.

The page is intentionally NOT linked from any menu, tools tile or navbar. It is
reachable only by typing the URL: http://127.0.0.1:5000/chart/test
Only the 1-minute interval is supported.
"""

import re
from datetime import datetime, timedelta

import pytz
from flask import Blueprint, jsonify, request, session

from database.auth_db import get_api_key_for_tradingview
from services.chart_history_utils import (
    CHART_INTERVAL_TRADING_DAYS as INTERVAL_TRADING_DAYS,
    IST,
    IST_OFFSET_SECONDS,
    fetch_chart_candles,
)
from utils.logging import get_logger
from utils.session import check_session_validity

logger = get_logger(__name__)

chart_test_bp = Blueprint("chart_test_bp", __name__)


@chart_test_bp.route("/chart/test/api/history", methods=["GET"])
@check_session_validity
def chart_test_history():
    """Return candles for the most recent N trading days at the given interval.

    ``interval`` is an OpenAlgo interval (1m/5m/15m). The lookback scales with
    it: 1m -> 1 trading day, 5m -> 3, 15m -> 9. A generous calendar window is
    fetched and the latest N IST dates with data are kept, which transparently
    skips weekends/holidays without a market-calendar lookup. An optional
    ``date=YYYY-MM-DD`` restricts the fetch to a single day (used by the page's
    periodic reconcile).
    """
    username = session.get("user")
    if not username:
        return jsonify({"status": "error", "message": "Session not found"}), 401

    api_key = get_api_key_for_tradingview(username)
    if not api_key:
        return jsonify(
            {"status": "error", "message": "No API key found. Generate one at /apikey first."}
        ), 404

    symbol = (request.args.get("symbol", "") or "").strip().upper()[:50]
    exchange = (request.args.get("exchange", "") or "").strip().upper()[:20]
    if not symbol or not exchange:
        return jsonify({"status": "error", "message": "symbol and exchange are required"}), 400

    interval = (request.args.get("interval", "1m") or "1m").strip()
    date_param = (request.args.get("date", "") or "").strip() or None

    try:
        payload, status_code = fetch_chart_candles(
            symbol=symbol,
            exchange=exchange,
            interval=interval,
            api_key=api_key,
            date_param=date_param,
        )
        return jsonify(payload), status_code
    except Exception as e:
        logger.exception(f"chart/test history error for {symbol}.{exchange}: {e}")
        return jsonify({"status": "error", "message": str(e)}), 500
