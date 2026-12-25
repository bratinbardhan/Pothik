"""Lightweight pure ASGI correlation-ID middleware (zero PII or body logging)."""

from __future__ import annotations

import re
from uuid import uuid4

_SAFE_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._:-]{1,64}$")
_HEADER_NAME = b"x-request-id"


class RequestIdMiddleware:
    """Propagate a sanitized X-Request-ID or generate a short correlation ID per HTTP request."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        incoming = ""
        for header_key, header_val in scope.get("headers") or ():
            if header_key.lower() == _HEADER_NAME:
                incoming = header_val.decode("ascii", errors="ignore").strip()
                break

        request_id = incoming if _SAFE_REQUEST_ID_RE.match(incoming) else uuid4().hex[:16]
        request_id_bytes = request_id.encode("ascii")

        async def send_with_request_id(message) -> None:
            if message["type"] == "http.response.start":
                raw_headers = list(message.get("headers") or [])
                existing_names = {k.lower() for k, _ in raw_headers}
                if _HEADER_NAME not in existing_names:
                    raw_headers.append((_HEADER_NAME, request_id_bytes))
                message = {**message, "headers": raw_headers}
            await send(message)

        await self.app(scope, receive, send_with_request_id)
