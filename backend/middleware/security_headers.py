"""Pure ASGI security headers middleware for Pothik API."""

from __future__ import annotations

from typing import Tuple

SECURITY_HEADERS: Tuple[Tuple[bytes, bytes], ...] = (
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"strict-origin-when-cross-origin"),
    (b"permissions-policy", b"camera=(), microphone=(), geolocation=(self)"),
)


class SecurityHeadersMiddleware:
    """Attach production HTTP security headers without altering CORS or WebSocket flows."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message) -> None:
            if message["type"] == "http.response.start":
                raw_headers = list(message.get("headers") or [])
                existing_names = {k.lower() for k, _ in raw_headers}
                for header_name, header_value in SECURITY_HEADERS:
                    if header_name not in existing_names:
                        raw_headers.append((header_name, header_value))
                message = {**message, "headers": raw_headers}
            await send(message)

        await self.app(scope, receive, send_with_headers)
