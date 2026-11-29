import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from app.config import settings

WINDOW_SECONDS = 60
_hits: dict[str, deque[float]] = defaultdict(deque)  # in memory: fine for one server process


def rate_limit(request: Request) -> None:
    """FastAPI dependency: allows each IP RATE_LIMIT_PER_MINUTE LLM calls per minute."""
    ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    hits = _hits[ip]
    while hits and now - hits[0] > WINDOW_SECONDS:
        hits.popleft()  # forget calls older than a minute
    if len(hits) >= settings.rate_limit_per_minute:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many requests. Please wait a minute and try again.",
        )
    hits.append(now)
