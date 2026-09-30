"""Socket.IO server singleton and thread-safe event emission.

The AsyncServer is created lazily so importing the module (or the FastAPI app
in tests) never binds an event loop. At startup, `main.py` captures the loop
that runs uvicorn; `emit_event` schedules the broadcast coroutine onto that
loop, which makes it safe to call from sync route handlers that FastAPI runs
in worker threads.
"""

import asyncio
import logging
import threading
from typing import Any

import socketio

from app.core.config import settings

logger = logging.getLogger(__name__)

_sio: socketio.AsyncServer | None = None
_server_loop: asyncio.AbstractEventLoop | None = None
_lock = threading.Lock()


def get_sio() -> socketio.AsyncServer:
    """Return the process-wide AsyncServer, creating it on first use."""
    global _sio
    with _lock:
        if _sio is None:
            _sio = socketio.AsyncServer(
                async_mode="asgi",
                cors_allowed_origins=settings.cors_origins,
                logger=logger,
            )
        return _sio


def capture_event_loop(loop: asyncio.AbstractEventLoop) -> None:
    """Record the ASGI server loop (called from the FastAPI lifespan)."""
    global _server_loop
    with _lock:
        _server_loop = loop


def emit_event(event: str, payload: dict[str, Any]) -> None:
    """Broadcast `payload` to every connected client.

    No-op when the server has not been created or the application loop has
    not been captured (unit tests, CLI scripts), so callers never crash.
    """
    sio = _sio
    loop = _server_loop
    if sio is None or loop is None or loop.is_closed():
        return
    try:
        asyncio.run_coroutine_threadsafe(sio.emit(event, payload), loop)
    except RuntimeError:
        logger.debug("Realtime event '%s' dropped", event)


def reset_for_tests() -> None:
    """Clear the captured loop between tests.

    The server instance is deliberately kept: `main.py` mounted it in an
    ASGIApp at import time, so replacing it here would desynchronise the
    mount from the emitter.
    """
    global _server_loop
    with _lock:
        _server_loop = None
