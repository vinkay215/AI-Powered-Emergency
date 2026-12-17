"""Small in-process WebSocket hub for operational refresh signals.

Events intentionally contain resource identifiers only. Clients always fetch the
authoritative snapshot through the authenticated REST API after receiving one.
"""

import asyncio
from datetime import datetime, timezone
from fastapi import WebSocket


class RealtimeHub:
    def __init__(self):
        self._connections: set[WebSocket] = set()
        self._lock = asyncio.Lock()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._sequence = 0

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        async with self._lock:
            self._loop = asyncio.get_running_loop()
            self._connections.add(websocket)
            self._sequence += 1
            sequence = self._sequence
        await websocket.send_json(
            {
                "type": "connected",
                "sequence": sequence,
                "occurred_at": datetime.now(timezone.utc).isoformat(),
            }
        )

    async def disconnect(self, websocket: WebSocket):
        async with self._lock:
            self._connections.discard(websocket)

    async def broadcast(self, event: dict):
        async with self._lock:
            self._sequence += 1
            payload = {
                **event,
                "sequence": self._sequence,
                "occurred_at": datetime.now(timezone.utc).isoformat(),
            }
            connections = tuple(self._connections)
        failed = []
        for websocket in connections:
            try:
                await websocket.send_json(payload)
            except Exception:
                failed.append(websocket)
        if failed:
            async with self._lock:
                for websocket in failed:
                    self._connections.discard(websocket)

    def publish(self, event: dict):
        loop = self._loop
        if loop is None or loop.is_closed():
            return
        asyncio.run_coroutine_threadsafe(self.broadcast(event), loop)


realtime_hub = RealtimeHub()


def queue_event(db, event_type: str, resource: str, resource_id: str | None = None):
    db.info.setdefault("realtime_events", []).append(
        {"type": event_type, "resource": resource, "resource_id": resource_id}
    )
