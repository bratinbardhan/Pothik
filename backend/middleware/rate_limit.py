"""Bounded thread-safe per-IP sliding-window rate limiter for Pothik API."""

from __future__ import annotations

from collections import OrderedDict, deque
import math
import os
import threading
import time
from typing import Deque, Dict, List, Tuple

from fastapi import HTTPException, Request

RATE_LIMIT_WINDOW_S = 60.0
RATE_LIMIT_MAX_BUCKETS = 2048
RATE_LIMITS: Dict[str, int] = {
    "dossier_export": 30,
    "sync_ops": 60,
    "proactive_check": 60,
}

_rate_limit_lock = threading.Lock()
_rate_limit_buckets: "OrderedDict[Tuple[str, str], Deque[float]]" = OrderedDict()
_rate_limit_last_prune: float = 0.0


def reset_rate_limits() -> None:
    """Clear all in-memory rate-limit buckets (for tests and maintenance)."""
    global _rate_limit_last_prune
    with _rate_limit_lock:
        _rate_limit_buckets.clear()
        _rate_limit_last_prune = 0.0


def _extract_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        first_ip = forwarded.split(",", 1)[0].strip()
        if first_ip:
            return first_ip[:64]
    if request.client and request.client.host:
        return str(request.client.host)[:64]
    return "unknown"


def _prune_rate_limit_buckets_locked(now: float, window_s: float) -> None:
    global _rate_limit_last_prune
    cutoff = now - window_s
    stale_keys: List[Tuple[str, str]] = []
    for bucket_key, dq in _rate_limit_buckets.items():
        while dq and dq[0] <= cutoff:
            dq.popleft()
        if not dq:
            stale_keys.append(bucket_key)
    for bucket_key in stale_keys:
        del _rate_limit_buckets[bucket_key]
    _rate_limit_last_prune = now


def enforce_rate_limit(request: Request, bucket_name: str) -> None:
    """Enforce per-IP sliding-window threshold; raises HTTP 429 with Retry-After."""
    if os.getenv("POTHIK_DISABLE_RATE_LIMIT", "").strip().lower() in {"1", "true", "yes", "on"}:
        return
    limit = int(RATE_LIMITS.get(bucket_name, 0))
    if limit <= 0:
        return
    window_s = float(RATE_LIMIT_WINDOW_S)
    client_ip = _extract_client_ip(request)
    key = (bucket_name, client_ip)
    now = time.monotonic()

    with _rate_limit_lock:
        if (
            len(_rate_limit_buckets) >= RATE_LIMIT_MAX_BUCKETS
            or (now - _rate_limit_last_prune) >= window_s
        ):
            _prune_rate_limit_buckets_locked(now, window_s)

        timestamps = _rate_limit_buckets.get(key)
        if timestamps is None:
            while len(_rate_limit_buckets) >= RATE_LIMIT_MAX_BUCKETS:
                _rate_limit_buckets.popitem(last=False)
            timestamps = deque()
            _rate_limit_buckets[key] = timestamps
        else:
            cutoff = now - window_s
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()
            _rate_limit_buckets.move_to_end(key)

        if len(timestamps) >= limit:
            retry_after = max(1, math.ceil(window_s - (now - timestamps[0])))
            raise HTTPException(
                status_code=429,
                detail="Too many requests right now. Please pause briefly and try again.",
                headers={"Retry-After": str(retry_after)},
            )

        timestamps.append(now)


_enforce_rate_limit = enforce_rate_limit
