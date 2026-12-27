import copy
import importlib
import os
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Optional, Tuple

from database.auth_db import get_auth_token_broker
from database.settings_db import get_analyze_mode
from events import AnalyzerErrorEvent, OrderFailedEvent, SplitCompletedEvent
from utils.constants import (
    REQUIRED_ORDER_FIELDS,
    VALID_ACTIONS,
    VALID_EXCHANGES,
    VALID_PRICE_TYPES,
    VALID_PRODUCT_TYPES,
)
from utils.event_bus import bus
from utils.logging import get_logger

# Initialize logger
logger = get_logger(__name__)

# Maximum number of orders allowed
MAX_ORDERS = 100


# Get rate limit from environment (default: 10 per second)
def get_order_rate_limit_count() -> int:
    """Parse integer order-per-second rate limit from ORDER_RATE_LIMIT."""
    rate_limit_str = os.getenv("ORDER_RATE_LIMIT", "10 per second")
    try:
        rate = int(rate_limit_str.split()[0])
        return rate if rate > 0 else 10
    except (ValueError, IndexError):
        return 10


def get_order_rate_limit():
    """Parse ORDER_RATE_LIMIT and return delay in seconds between orders"""
    rate = get_order_rate_limit_count()
    return 1.0 / rate if rate > 0 else 0.1


def emit_analyzer_error(request_data: dict[str, Any], error_message: str) -> dict[str, Any]:
    """
    Helper function to emit analyzer error events via the event bus.

    Args:
        request_data: Original request data
        error_message: Error message to emit

    Returns:
        Error response dictionary
    """
    error_response = {"mode": "analyze", "status": "error", "message": error_message}

    # Store complete request data without apikey
    analyzer_request = request_data.copy()
    if "apikey" in analyzer_request:
        del analyzer_request["apikey"]
    analyzer_request["api_type"] = "splitorder"

    bus.publish(AnalyzerErrorEvent(
        mode="analyze",
        api_type="splitorder",
        request_data=analyzer_request,
        response_data=error_response,
        error_message=error_message,
        api_key=request_data.get("apikey", ""),
    ))

    return error_response


def import_broker_module(broker_name: str) -> Any | None:
    """
    Dynamically import the broker-specific order API module.

    Args:
        broker_name: Name of the broker

    Returns:
        The imported module or None if import fails
    """
    try:
        module_path = f"broker.{broker_name}.api.order_api"
        broker_module = importlib.import_module(module_path)
        return broker_module
    except ImportError as error:
        logger.error(f"Error importing broker module '{module_path}': {error}")
        return None


def place_single_order(
    order_data: dict[str, Any],
    broker_module: Any,
    auth_token: str,
    order_num: int,
    total_orders: int,
) -> dict[str, Any]:
    """
    Place a single order (no per-order event emission - summary event emitted at end)

    Args:
        order_data: Order data
        broker_module: Broker module
        auth_token: Authentication token
        order_num: Order number in the sequence
        total_orders: Total number of orders

    Returns:
        Order result dictionary
    """
    try:
        # Place the order using place_order_api
        res, response_data, order_id = broker_module.place_order_api(order_data, auth_token)

        if res.status == 200:
            # No per-order event emission - a summary event is emitted at the end of all orders
            return {
                "order_num": order_num,
                "quantity": int(order_data["quantity"]),
                "status": "success",
                "orderid": order_id,
            }
        else:
            message = (
                response_data.get("message", "Failed to place order")
                if isinstance(response_data, dict)
                else "Failed to place order"
            )
            return {
                "order_num": order_num,
                "quantity": int(order_data["quantity"]),
                "status": "error",
                "message": message,
            }

    except Exception as e:
        logger.exception(f"Error placing order {order_num}: {e}")
        return {
            "order_num": order_num,
            "quantity": int(order_data["quantity"]),
            "status": "error",
            "message": "Failed to place order due to internal error",
        }


def split_order_with_auth(
    split_data: dict[str, Any],
    auth_token: str,
    broker: str,
    original_data: dict[str, Any],
    prefetched_quote: dict[str, Any] | None = None,
) -> tuple[bool, dict[str, Any], int]:
    """
    Split a large order into multiple orders of specified size using provided auth token.

    Args:
        split_data: Split order data
        auth_token: Authentication token for the broker API
        broker: Name of the broker
        original_data: Original request data for logging

    Returns:
        Tuple containing:
        - Success status (bool)
        - Response data (dict)
        - HTTP status code (int)
    """
    split_request_data = copy.deepcopy(original_data)
    if "apikey" in split_request_data:
        split_request_data.pop("apikey", None)

    # Validate quantities
    try:
        split_size = int(split_data["splitsize"])
        total_quantity = int(split_data["quantity"])
        if split_size <= 0:
            error_message = "Split size must be greater than 0"
            if get_analyze_mode():
                return False, emit_analyzer_error(original_data, error_message), 400
            error_response = {"status": "error", "message": error_message}
            bus.publish(OrderFailedEvent(
                mode="live",
                api_type="splitorder",
                request_data=split_request_data,
                response_data=error_response,
                error_message=error_message,
                api_key=original_data.get("apikey", ""),
            ))
            return False, error_response, 400

        # Calculate number of full-size orders and remaining quantity
        num_full_orders = total_quantity // split_size
        remaining_qty = total_quantity % split_size

        # Check if total number of orders exceeds limit
        total_orders = num_full_orders + (1 if remaining_qty > 0 else 0)
        if total_orders > MAX_ORDERS:
            error_message = f"Total number of orders would exceed maximum limit of {MAX_ORDERS}"
            if get_analyze_mode():
                return False, emit_analyzer_error(original_data, error_message), 400
            error_response = {"status": "error", "message": error_message}
            bus.publish(OrderFailedEvent(
                mode="live",
                api_type="splitorder",
                request_data=split_request_data,
                response_data=error_response,
                error_message=error_message,
                api_key=original_data.get("apikey", ""),
            ))
            return False, error_response, 400

    except ValueError:
        error_message = "Invalid quantity or split size"
        if get_analyze_mode():
            return False, emit_analyzer_error(original_data, error_message), 400
        error_response = {"status": "error", "message": error_message}
        bus.publish(OrderFailedEvent(
            mode="live",
            api_type="splitorder",
            request_data=split_request_data,
            response_data=error_response,
            error_message=error_message,
            api_key=original_data.get("apikey", ""),
        ))
        return False, error_response, 400

    order_quantities = [split_size] * num_full_orders + (
        [remaining_qty] if remaining_qty > 0 else []
    )

    # If in analyze mode, route to sandbox for sandbox trading
    if get_analyze_mode():
        import services.sandbox_service as sandbox_service

        api_key = original_data.get("apikey")
        if not api_key:
            return (
                False,
                emit_analyzer_error(original_data, "API key required for sandbox mode"),
                400,
            )

        analyze_results = []

        # Check if caller already provided a valid prefetched quote (e.g. scalping tick),
        # avoiding a redundant REST quote fetch.
        quote_to_use = None
        if prefetched_quote and isinstance(prefetched_quote, dict):
            try:
                if float(prefetched_quote.get("ltp") or 0) > 0:
                    quote_to_use = prefetched_quote
            except (TypeError, ValueError):
                quote_to_use = None

        if quote_to_use is None:
            # Pre-fetch quote once for the symbol — all split orders share the
            # same symbol, so N individual REST calls are redundant.
            try:
                from services.quotes_service import get_quotes

                success_q, q_response, _ = get_quotes(
                    symbol=split_data.get("symbol"),
                    exchange=split_data.get("exchange"),
                    api_key=api_key,
                )
                if success_q and "data" in q_response:
                    quote_to_use = q_response["data"]
                    logger.info(
                        f"Pre-fetched quote for split order: {split_data.get('symbol')} "
                        f"LTP={quote_to_use.get('ltp')}"
                    )
            except Exception as e:
                logger.debug(
                    f"Quote pre-fetch failed for split order, falling back to per-order fetch: {e}"
                )

        # Atomic batch fast-path for unpatched real sandbox_place_order + MARKET slices:
        # replaces 6*N serial SQLite commits with 1 atomic commit + 1 batch tag write.
        sandbox_fn = sandbox_service.sandbox_place_order
        is_real_sandbox = (
            getattr(sandbox_fn, "__module__", "") == "services.sandbox_service"
            and getattr(sandbox_fn, "__name__", "") == "sandbox_place_order"
        )
        batch_handled = False
        if (
            is_real_sandbox
            and len(order_quantities) > 1
            and str(split_data.get("pricetype") or split_data.get("price_type") or "MARKET").upper()
            == "MARKET"
            and quote_to_use is not None
        ):
            batch_ok, batch_payload, batch_code = sandbox_service.sandbox_place_split_orders(
                split_data,
                api_key,
                order_quantities,
                prefetched_quote=quote_to_use,
            )
            if batch_code != 0:
                batch_handled = True
                if batch_ok:
                    analyze_results = batch_payload
                else:
                    err_msg = (
                        batch_payload.get("message", "Order placement failed")
                        if isinstance(batch_payload, dict)
                        else "Order placement failed"
                    )
                    analyze_results = [
                        {
                            "order_num": idx + 1,
                            "quantity": qty,
                            "status": "error",
                            "message": err_msg,
                        }
                        for idx, qty in enumerate(order_quantities)
                    ]

        if not batch_handled:
            for idx, qty in enumerate(order_quantities):
                order_data = {**split_data, "quantity": str(qty), "apikey": api_key}
                success, response, status_code = sandbox_fn(
                    order_data,
                    api_key,
                    {"apikey": api_key, "order_type": "split"},
                    prefetched_quote=quote_to_use,
                )

                if success:
                    analyze_results.append(
                        {
                            "order_num": idx + 1,
                            "quantity": qty,
                            "status": "success",
                            "orderid": response.get("orderid"),
                        }
                    )
                else:
                    analyze_results.append(
                        {
                            "order_num": idx + 1,
                            "quantity": qty,
                            "status": "error",
                            "message": response.get("message", "Order placement failed"),
                        }
                    )

        response_data = {
            "mode": "analyze",
            "status": "success",
            "total_quantity": total_quantity,
            "split_size": split_size,
            "results": analyze_results,
        }

        # Store complete request data without apikey
        analyzer_request = split_request_data.copy()
        analyzer_request["api_type"] = "splitorder"

        successful_orders = sum(1 for r in analyze_results if r.get("status") == "success")
        bus.publish(SplitCompletedEvent(
            mode="analyze",
            api_type="splitorder",
            strategy=split_data.get("strategy", ""),
            symbol=split_data.get("symbol", ""),
            exchange=split_data.get("exchange", ""),
            action=split_data.get("action", ""),
            pricetype=split_data.get("pricetype", ""),
            product=split_data.get("product", ""),
            total_quantity=total_quantity,
            split_size=split_size,
            results=analyze_results,
            successful=successful_orders,
            total=len(analyze_results),
            request_data=analyzer_request,
            response_data=response_data,
            api_key=split_data.get("apikey", ""),
        ))

        return True, response_data, 200

    # Live mode - process actual orders
    broker_module = import_broker_module(broker)
    if broker_module is None:
        error_response = {"status": "error", "message": "Broker-specific module not found"}
        bus.publish(OrderFailedEvent(
            mode="live",
            api_type="splitorder",
            request_data=split_request_data,
            response_data=error_response,
            error_message="Broker-specific module not found",
            api_key=original_data.get("apikey", ""),
        ))
        return False, error_response, 404

    # Process live split orders concurrently in rate-limit-sized waves (up to ORDER_RATE_LIMIT/s)
    # so 2..10 freeze slices complete in 1 broker RTT (~50-100ms) instead of N * (RTT + 100ms sleep).
    results = []
    if total_orders == 1:
        order_data = {**split_data, "quantity": str(order_quantities[0])}
        results.append(place_single_order(order_data, broker_module, auth_token, 1, 1))
    else:
        rate_count = max(1, get_order_rate_limit_count())
        order_delay = get_order_rate_limit()
        wave_delay = order_delay * rate_count
        max_workers = min(total_orders, rate_count)

        with ThreadPoolExecutor(max_workers=max_workers, thread_name_prefix="split_order") as pool:
            for wave_start in range(0, total_orders, rate_count):
                if wave_start > 0:
                    time.sleep(wave_delay)
                wave_end = min(wave_start + rate_count, total_orders)
                futures = [
                    pool.submit(
                        place_single_order,
                        {**split_data, "quantity": str(order_quantities[idx])},
                        broker_module,
                        auth_token,
                        idx + 1,
                        total_orders,
                    )
                    for idx in range(wave_start, wave_end)
                ]
                for fut in futures:
                    results.append(fut.result())

        results.sort(key=lambda r: int(r.get("order_num", 0)))

    # Log the split order results
    response_data = {
        "status": "success",
        "total_quantity": total_quantity,
        "split_size": split_size,
        "results": results,
    }

    successful_orders = sum(1 for r in results if r.get("status") == "success")
    bus.publish(SplitCompletedEvent(
        mode="live",
        api_type="splitorder",
        strategy=split_data.get("strategy", ""),
        symbol=split_data.get("symbol", ""),
        exchange=split_data.get("exchange", ""),
        action=split_data.get("action", ""),
        pricetype=split_data.get("pricetype", ""),
        product=split_data.get("product", ""),
        total_quantity=total_quantity,
        split_size=split_size,
        results=results,
        successful=successful_orders,
        total=len(results),
        request_data=split_request_data,
        response_data=response_data,
        api_key=original_data.get("apikey", ""),
    ))

    return True, response_data, 200


def split_order(
    split_data: dict[str, Any],
    api_key: str | None = None,
    auth_token: str | None = None,
    broker: str | None = None,
    prefetched_quote: dict[str, Any] | None = None,
) -> tuple[bool, dict[str, Any], int]:
    """
    Split a large order into multiple orders of specified size.
    Supports both API-based authentication and direct internal calls.

    Args:
        split_data: Split order data
        api_key: OpenAlgo API key (for API-based calls)
        auth_token: Direct broker authentication token (for internal calls)
        broker: Direct broker name (for internal calls)
        prefetched_quote: Pre-fetched quote dictionary to avoid redundant quote fetches

    Returns:
        Tuple containing:
        - Success status (bool)
        - Response data (dict)
        - HTTP status code (int)
    """
    original_data = copy.deepcopy(split_data)
    if api_key:
        original_data["apikey"] = api_key

    # Add API key to split data if provided (needed for validation)
    if api_key:
        split_data["apikey"] = api_key

    # Case 1: API-based authentication
    if api_key and not (auth_token and broker):
        # Check if order should be routed to Action Center (semi-auto mode)
        from services.order_router_service import queue_order, should_route_to_pending

        if should_route_to_pending(api_key, "splitorder"):
            return queue_order(api_key, original_data, "splitorder")

        AUTH_TOKEN, broker_name = get_auth_token_broker(api_key)
        if AUTH_TOKEN is None:
            error_response = {"status": "error", "message": "Invalid openalgo apikey"}
            # Skip logging for invalid API keys to prevent database flooding
            return False, error_response, 403

        return split_order_with_auth(
            split_data, AUTH_TOKEN, broker_name, original_data, prefetched_quote=prefetched_quote
        )

    # Case 2: Direct internal call with auth_token and broker
    elif auth_token and broker:
        return split_order_with_auth(
            split_data, auth_token, broker, original_data, prefetched_quote=prefetched_quote
        )

    # Case 3: Invalid parameters
    else:
        error_response = {
            "status": "error",
            "message": "Either api_key or both auth_token and broker must be provided",
        }
        return False, error_response, 400
