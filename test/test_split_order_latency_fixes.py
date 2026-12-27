"""Regression tests for multi-order / split scalping latency optimizations.

Verifies:
1. Scalping entry and exit routes propagate live LTP as prefetched_quote to split_order.
2. split_order_with_auth reuses caller-provided prefetched_quote without REST quote fetches.
3. Sandbox OrderManager tags StrategyOrderTag prior to immediate fill execution (avoiding
   pending fill buffering / pruning storms).
4. record_order_tags_batch records multiple strategy tags in a single batch and drains pending fills.
5. _buffer_fill throttles _prune_pending_fills across bursts of untagged fills.
6. database.sandbox_db.get_config caches lookups and invalidates on set_config.
"""

from types import SimpleNamespace
from unittest import mock

import pytest
from flask import Flask
from sqlalchemy import create_engine
from sqlalchemy.orm import scoped_session, sessionmaker
from sqlalchemy.pool import NullPool

import blueprints.scalping as scalping_bp_module
import database.symbol as symbol_db
import restx_api  # noqa: F401 - resolve circular import cleanly
import utils.session as session_utils
from blueprints.scalping import scalping_bp
from database import sandbox_db
from database import strategy_book_db as book


@pytest.fixture
def scalping_client(monkeypatch):
    from database.latency_db import init_latency_db

    init_latency_db()

    app = Flask(__name__)
    app.config.update(TESTING=True, SECRET_KEY="test")
    app.register_blueprint(scalping_bp)
    monkeypatch.setattr(session_utils, "is_session_valid", lambda: True)
    monkeypatch.setattr(scalping_bp_module, "get_api_key_for_tradingview", lambda u: "test-key")
    monkeypatch.setattr(scalping_bp_module, "get_analyze_mode", lambda: False)

    import database.qty_freeze_db as qty_freeze_db

    engine = create_engine("sqlite:///:memory:")
    symbol_db.Base.metadata.create_all(engine)
    db = sessionmaker(bind=engine)()
    db.add(
        symbol_db.SymToken(
            symbol="NIFTY26DEC2424000CE",
            brsymbol="NIFTY26DEC2424000CE",
            name="NIFTY",
            exchange="NFO",
            expiry="26-DEC-24",
            lotsize=65,
            instrumenttype="CE",
            tick_size=0.05,
        )
    )
    db.commit()
    monkeypatch.setattr(symbol_db, "db_session", db)
    monkeypatch.setattr(qty_freeze_db, "get_freeze_qty_for_option", lambda s, e: 1800)

    with app.test_client() as client:
        with client.session_transaction() as sess:
            sess["user"] = "tester"
        yield client


class TestPrefetchedQuotePropagation:
    def test_scalping_entry_split_passes_prefetched_quote(self, scalping_client, monkeypatch):
        captured: list[dict] = []

        def fake_split_order(split_data=None, prefetched_quote=None, **_):
            captured.append({"split_data": dict(split_data), "prefetched_quote": prefetched_quote})
            return True, {"status": "success", "split_size": split_data["splitsize"]}, 200

        import services.split_order_service as sos

        monkeypatch.setattr(sos, "split_order", fake_split_order)

        resp = scalping_client.post(
            "/scalping/api/order",
            json={
                "symbol": "NIFTY26DEC2424000CE",
                "exchange": "NFO",
                "action": "BUY",
                "product": "MIS",
                "quantity": 1820,  # > 1755 freeze => split_order
                "ltp": 142.5,
            },
        )
        assert resp.status_code == 200
        assert len(captured) == 1
        assert captured[0]["prefetched_quote"] == {"ltp": 142.5}

    def test_close_leg_passes_ltp_as_prefetched_quote_to_split_and_single_order(
        self, scalping_client, monkeypatch
    ):
        split_calls: list[dict] = []
        place_calls: list[dict] = []

        def fake_split_order(split_data=None, prefetched_quote=None, **_):
            split_calls.append({"split_data": dict(split_data), "prefetched_quote": prefetched_quote})
            return (
                True,
                {"status": "success", "results": [{"quantity": 1755, "status": "success"}, {"quantity": 65, "status": "success"}]},
                200,
            )

        def fake_place_order(order_data=None, prefetched_quote=None, **_):
            place_calls.append({"order_data": dict(order_data), "prefetched_quote": prefetched_quote})
            return True, {"status": "success", "orderid": "ord1"}, 200

        import services.place_order_service as pos
        import services.split_order_service as sos

        monkeypatch.setattr(sos, "split_order", fake_split_order)
        monkeypatch.setattr(pos, "place_order", fake_place_order)

        resp_split = scalping_client.post(
            "/scalping/api/close_leg",
            json={
                "symbol": "NIFTY26DEC2424000CE",
                "exchange": "NFO",
                "action": "SELL",
                "product": "MIS",
                "quantity": 1820,
                "ltp": 155.75,
            },
        )
        assert resp_split.status_code == 200
        assert len(split_calls) == 1
        assert split_calls[0]["prefetched_quote"] == {"ltp": 155.75}

        resp_single = scalping_client.post(
            "/scalping/api/close_leg",
            json={
                "symbol": "NIFTY26DEC2424000CE",
                "exchange": "NFO",
                "action": "SELL",
                "product": "MIS",
                "quantity": 65,
                "ltp": 156.0,
            },
        )
        assert resp_single.status_code == 200
        assert len(place_calls) == 1
        assert place_calls[0]["prefetched_quote"] == {"ltp": 156.0}

    def test_split_service_analyze_mode_skips_get_quotes_when_prefetched(self, monkeypatch):
        from services import quotes_service
        from services import split_order_service as sos

        quote_fetches = 0

        def fail_get_quotes(**_):
            nonlocal quote_fetches
            quote_fetches += 1
            raise AssertionError("get_quotes should not be called when prefetched_quote is valid")

        received_quotes: list[dict | None] = []

        def fake_sandbox_place_order(order_data, api_key, original_data, prefetched_quote=None):
            received_quotes.append(prefetched_quote)
            return True, {"status": "success", "orderid": f"oid{len(received_quotes)}"}, 200

        monkeypatch.setattr(sos, "get_analyze_mode", lambda: True)
        monkeypatch.setattr(quotes_service, "get_quotes", fail_get_quotes)
        monkeypatch.setattr("services.sandbox_service.sandbox_place_order", fake_sandbox_place_order)

        success, response, code = sos.split_order_with_auth(
            {
                "strategy": "Scalping",
                "symbol": "NIFTY26DEC2424000CE",
                "exchange": "NFO",
                "action": "BUY",
                "quantity": 3510,
                "splitsize": 1755,
                "pricetype": "MARKET",
                "product": "MIS",
            },
            "tok",
            "zerodha",
            {"apikey": "key"},
            prefetched_quote={"ltp": 120.5},
        )
        assert success is True and code == 200
        assert quote_fetches == 0
        assert received_quotes == [{"ltp": 120.5}, {"ltp": 120.5}]


class TestStrategyBookBatchAndThrottle:
    @pytest.fixture
    def isolated_book(self, tmp_path, monkeypatch):
        own = create_engine(f"sqlite:///{tmp_path / 'strategy_book.db'}", poolclass=NullPool)
        session = scoped_session(sessionmaker(autocommit=False, autoflush=False, bind=own))
        book.Base.metadata.create_all(bind=own)
        monkeypatch.setattr(book, "db_session", session)
        monkeypatch.setattr(book, "_initialized", True)
        monkeypatch.setattr(book, "_last_prune_pending_fills_time", 0.0)
        yield session
        session.remove()
        own.dispose()

    def test_record_order_tags_batch_tags_multiple_and_drains_pending(self, isolated_book):
        # Buffer a fill for ord-2 before tagging
        book.apply_fill("ord-2", 65, 100.0, "BUY")
        assert isolated_book.query(book.StrategyPendingFill).count() == 1

        added = book.record_order_tags_batch(
            [
                {
                    "orderid": "ord-1",
                    "user_id": "u1",
                    "strategy": "Scalping",
                    "symbol": "NIFTY26DEC2424000CE",
                    "exchange": "NFO",
                    "product": "MIS",
                },
                {
                    "orderid": "ord-2",
                    "user_id": "u1",
                    "strategy": "Scalping",
                    "symbol": "NIFTY26DEC2424000CE",
                    "exchange": "NFO",
                    "product": "MIS",
                },
                # Duplicate should be ignored cleanly
                {
                    "orderid": "ord-1",
                    "user_id": "u1",
                    "strategy": "Scalping",
                    "symbol": "NIFTY26DEC2424000CE",
                    "exchange": "NFO",
                    "product": "MIS",
                },
            ]
        )

        assert added == 2
        assert isolated_book.query(book.StrategyOrderTag).count() == 2
        assert isolated_book.query(book.StrategyPendingFill).count() == 0
        pos = isolated_book.query(book.StrategyPosition).one()
        assert pos.quantity == 65.0
        assert pos.average_price == 100.0

    def test_buffer_fill_throttles_prune_pending_fills(self, isolated_book, monkeypatch):
        prune_calls = 0

        def count_prune():
            nonlocal prune_calls
            prune_calls += 1

        monkeypatch.setattr(book, "_prune_pending_fills", count_prune)

        for i in range(20):
            book._buffer_fill(f"untagged-{i}", 10, 50.0, "BUY")

        assert prune_calls == 1
        assert isolated_book.query(book.StrategyPendingFill).count() == 20


class TestSandboxImmediateTaggingAndConfigCache:
    def test_sandbox_config_cache_hits_and_invalidates(self):
        from sqlalchemy import event

        sandbox_db.init_db()
        with sandbox_db._config_cache_lock:
            sandbox_db._config_cache.clear()

        assert sandbox_db.set_config("option_buy_leverage", "2") is True

        query_count = 0

        def count_sql(conn, cursor, statement, parameters, context, executemany):
            nonlocal query_count
            if "sandbox_config" in statement.lower() and statement.lstrip().upper().startswith("SELECT"):
                query_count += 1

        event.listen(sandbox_db.engine, "before_cursor_execute", count_sql)
        try:
            # First call misses cache -> 1 SQL SELECT; subsequent calls hit cache -> 0 extra queries
            assert sandbox_db.get_config("option_buy_leverage") == "2"
            assert sandbox_db.get_config("option_buy_leverage") == "2"
            assert sandbox_db.get_config("option_buy_leverage") == "2"
            assert query_count == 1

            # Updating via set_config invalidates the key immediately
            assert sandbox_db.set_config("option_buy_leverage", "3") is True
            assert sandbox_db.get_config("option_buy_leverage") == "3"
            assert query_count >= 2
        finally:
            event.remove(sandbox_db.engine, "before_cursor_execute", count_sql)
            sandbox_db.set_config("option_buy_leverage", "1")
            sandbox_db.db_session.remove()

    def test_sandbox_place_order_tags_strategy_before_fill(self, monkeypatch):
        sandbox_db.init_db()
        book.init_strategy_book_db()
        with sandbox_db._config_cache_lock:
            sandbox_db._config_cache.clear()

        import sandbox.fund_manager as fm
        import sandbox.order_manager as om
        import utils.event_bus as eb

        sym = SimpleNamespace(
            symbol="NIFTY26DEC2424000CE", exchange="NFO", lotsize=65, tick_size=0.05
        )
        monkeypatch.setattr(om, "get_symbol_info", lambda s, e: sym)
        monkeypatch.setattr(fm, "get_symbol_info", lambda s, e: sym)
        monkeypatch.setattr(eb.bus, "publish", lambda ev: None)

        uid = "latency-fix-test-user"
        mgr = om.OrderManager(uid)
        ok, resp, code = mgr.place_order(
            {
                "symbol": "NIFTY26DEC2424000CE",
                "exchange": "NFO",
                "action": "BUY",
                "quantity": 65,
                "price_type": "MARKET",
                "product": "NRML",
                "strategy": "ScalpingLatencyTest",
            },
            prefetched_quote={"ltp": 100.0},
        )
        assert ok is True and code == 200, resp
        orderid = resp["orderid"]

        try:
            # Tag was written synchronously before the fill completed
            tag = book.db_session.query(book.StrategyOrderTag).filter_by(orderid=orderid).one_or_none()
            assert tag is not None
            assert tag.strategy == "ScalpingLatencyTest"

            # Applying the fill now books directly without touching StrategyPendingFill
            pending_before = (
                book.db_session.query(book.StrategyPendingFill).filter_by(orderid=orderid).count()
            )
            assert pending_before == 0

            result = book.apply_fill(orderid, 65, 100.0, "BUY")
            assert result is not None
            assert result["booked_quantity"] == 65.0
            assert book.db_session.query(book.StrategyPendingFill).filter_by(orderid=orderid).count() == 0
        finally:
            book.db_session.query(book.StrategyOrderTag).filter_by(orderid=orderid).delete()
            book.db_session.query(book.StrategyPosition).filter_by(user_id=uid).delete()
            book.db_session.commit()
            book.db_session.remove()
            sandbox_db.db_session.query(sandbox_db.SandboxTrades).filter_by(user_id=uid).delete()
            sandbox_db.db_session.query(sandbox_db.SandboxOrders).filter_by(user_id=uid).delete()
            sandbox_db.db_session.query(sandbox_db.SandboxPositions).filter_by(user_id=uid).delete()
            sandbox_db.db_session.query(sandbox_db.SandboxFunds).filter_by(user_id=uid).delete()
            sandbox_db.db_session.commit()
            sandbox_db.db_session.remove()


class TestUltraFastMultiOrderAndScalpingCache:
    def test_live_split_order_runs_concurrent_wave_within_rate_limit(self, monkeypatch):
        import time as real_time

        from services import split_order_service as sos

        def slow_broker_api(order_data, auth_token):
            real_time.sleep(0.04)  # 40ms simulated broker HTTP RTT per order
            return SimpleNamespace(status=200), {}, f"oid-{order_data['quantity']}"

        broker_module = SimpleNamespace(place_order_api=slow_broker_api)
        monkeypatch.setattr(sos, "import_broker_module", lambda b: broker_module)
        monkeypatch.setattr(sos, "get_analyze_mode", lambda: False)
        monkeypatch.setattr(sos.bus, "publish", lambda ev: None)
        monkeypatch.setenv("ORDER_RATE_LIMIT", "10 per second")

        t0 = real_time.perf_counter()
        success, response, code = sos.split_order_with_auth(
            {
                "strategy": "Scalping",
                "symbol": "NIFTY26DEC2424000CE",
                "exchange": "NFO",
                "action": "BUY",
                "quantity": 7085,  # 4 * 1755 + 65 = 5 child orders
                "splitsize": 1755,
                "pricetype": "MARKET",
                "product": "NRML",
            },
            "tok",
            "zerodha",
            {"apikey": "key"},
        )
        elapsed_ms = (real_time.perf_counter() - t0) * 1000.0

        assert success is True and code == 200
        assert [r["quantity"] for r in response["results"]] == [1755, 1755, 1755, 1755, 65]
        # 5 * 40ms serial + 4 * 100ms sleep = 600ms previously; parallel wave finishes in ~40-90ms
        assert elapsed_ms < 140.0

    def test_analyze_split_order_executes_atomically_in_one_batch(self, monkeypatch):
        sandbox_db.init_db()
        book.init_strategy_book_db()
        with sandbox_db._config_cache_lock:
            sandbox_db._config_cache.clear()

        import sandbox.execution_engine as ee
        import sandbox.fund_manager as fm
        import sandbox.order_manager as om
        import services.sandbox_service as ss
        import services.split_order_service as sos
        import utils.event_bus as eb

        sym = SimpleNamespace(
            symbol="NIFTY26DEC2424000CE",
            exchange="NFO",
            lotsize=65,
            tick_size=0.05,
            contract_value=1.0,
        )
        monkeypatch.setattr(om, "get_symbol_info", lambda s, e: sym)
        monkeypatch.setattr(ee, "get_symbol_info", lambda s, e: sym)
        monkeypatch.setattr(fm, "get_symbol_info", lambda s, e: sym)
        monkeypatch.setattr(eb.bus, "publish", lambda ev: None)
        monkeypatch.setattr(sos, "get_analyze_mode", lambda: True)
        uid = "split-batch-latency-user"
        monkeypatch.setattr(ss, "get_user_id_from_apikey", lambda k: uid)

        ok, resp, code = sos.split_order_with_auth(
            {
                "strategy": "Scalping",
                "symbol": "NIFTY26DEC2424000CE",
                "exchange": "NFO",
                "action": "BUY",
                "quantity": 5330,  # 3 * 1755 + 65 = 4 child orders
                "splitsize": 1755,
                "pricetype": "MARKET",
                "product": "NRML",
            },
            "tok",
            "zerodha",
            {"apikey": "key"},
            prefetched_quote={"ltp": 120.0},
        )
        assert ok is True and code == 200, resp
        assert [r["quantity"] for r in resp["results"]] == [1755, 1755, 1755, 65]

        order_ids = [r["orderid"] for r in resp["results"]]
        try:
            assert (
                sandbox_db.db_session.query(sandbox_db.SandboxOrders)
                .filter(sandbox_db.SandboxOrders.orderid.in_(order_ids))
                .count()
                == 4
            )
            assert (
                sandbox_db.db_session.query(sandbox_db.SandboxTrades)
                .filter(sandbox_db.SandboxTrades.orderid.in_(order_ids))
                .count()
                == 4
            )
            pos = (
                sandbox_db.db_session.query(sandbox_db.SandboxPositions)
                .filter_by(user_id=uid, symbol="NIFTY26DEC2424000CE")
                .one()
            )
            assert pos.quantity == 5330
            assert (
                book.db_session.query(book.StrategyOrderTag)
                .filter(book.StrategyOrderTag.orderid.in_(order_ids))
                .count()
                == 4
            )
            is_ok, disc = fm.validate_margin_consistency(uid)
            assert is_ok is True and disc == 0
        finally:
            book.db_session.query(book.StrategyOrderTag).filter(
                book.StrategyOrderTag.orderid.in_(order_ids)
            ).delete(synchronize_session=False)
            book.db_session.query(book.StrategyPosition).filter_by(user_id=uid).delete()
            book.db_session.commit()
            book.db_session.remove()
            sandbox_db.db_session.query(sandbox_db.SandboxTrades).filter_by(user_id=uid).delete()
            sandbox_db.db_session.query(sandbox_db.SandboxOrders).filter_by(user_id=uid).delete()
            sandbox_db.db_session.query(sandbox_db.SandboxPositions).filter_by(user_id=uid).delete()
            sandbox_db.db_session.query(sandbox_db.SandboxFunds).filter_by(user_id=uid).delete()
            sandbox_db.db_session.commit()
            sandbox_db.db_session.remove()

    def test_scalping_track_symbol_cache_skips_repeat_queries(self, tmp_path, monkeypatch):
        from sqlalchemy import event

        import database.scalping_db as sdb

        own = create_engine(f"sqlite:///{tmp_path / 'scalping.db'}", poolclass=NullPool)
        session = scoped_session(sessionmaker(autocommit=False, autoflush=False, bind=own))
        sdb.Base.metadata.create_all(bind=own)
        monkeypatch.setattr(sdb, "db_session", session)
        with sdb._tracked_lock:
            sdb._tracked_cache.clear()

        sql_count = 0

        def count_sql(conn, cursor, statement, parameters, context, executemany):
            nonlocal sql_count
            if "scalping_tracked_symbol" in statement.lower():
                sql_count += 1

        event.listen(own, "before_cursor_execute", count_sql)
        try:
            assert sdb.track_symbol("NIFTY26DEC2424000CE", "NFO", "NRML", mode="live") is True
            first_count = sql_count
            assert first_count >= 1

            # Repeat tracking on the same symbol uses cache (0 SQLite roundtrips)
            assert sdb.track_symbol("NIFTY26DEC2424000CE", "NFO", "NRML", mode="live") is True
            assert sdb.track_symbol("NIFTY26DEC2424000CE", "NFO", "NRML", mode="live") is True
            assert sql_count == first_count

            # Clearing tracked symbols invalidates the cache
            assert sdb.clear_tracked_symbols(mode="live") is True
            count_after_clear = sql_count
            assert sdb.track_symbol("NIFTY26DEC2424000CE", "NFO", "NRML", mode="live") is True
            assert sql_count > count_after_clear
        finally:
            event.remove(own, "before_cursor_execute", count_sql)
            session.remove()
            own.dispose()
