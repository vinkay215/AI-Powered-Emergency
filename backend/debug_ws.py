"""Debug WS handshake failure."""
import logging
import socket
import threading
import time

import socketio
import uvicorn

logging.basicConfig(level=logging.DEBUG)

from app.main import app  # noqa: E402

with socket.socket() as probe:
    probe.bind(("127.0.0.1", 0))
    port = probe.getsockname()[1]

config = uvicorn.Config(app, host="127.0.0.1", port=port, log_level="debug", lifespan="on")
server = uvicorn.Server(config)
thread = threading.Thread(target=server.run, daemon=True)
thread.start()
while not server.started:
    time.sleep(0.05)

client = socketio.Client(logger=True, engineio_logger=True)
client.on("queue:updated", lambda data: print(">>> EVENT", data))
try:
    client.connect(
        f"http://127.0.0.1:{port}",
        socketio_path="/ws/socket.io",
        transports=["websocket"],
        wait_timeout=5,
    )
    print("CONNECTED")
except Exception as exc:
    print("CONNECT FAILED:", type(exc).__name__, exc)
finally:
    client.disconnect()
    server.should_exit = True
    thread.join(timeout=5)
