"""AI-Powered Emergency Triage API."""

import asyncio
from contextlib import asynccontextmanager

import socketio
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import SQLAlchemyError

from app.api import health, v1
from app.core.config import settings
from app.realtime.manager import capture_event_loop, get_sio
from app.repositories import ConflictError, InvalidStateError, ResourceNotFoundError


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Routes run in worker threads, so emission must be scheduled onto the
    # single loop that serves the ASGI application.
    capture_event_loop(asyncio.get_running_loop())
    yield


app = FastAPI(
    title="AI-Powered Emergency Triage API",
    version="0.1.0",
    description="REST API for emergency patient triage and patient flow management.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, tags=["health"])
app.include_router(v1.router)

# Socket.IO lives under /ws so the client path becomes /ws/socket.io, exactly
# what `frontend/src/lib/realtime/socket-client.ts` configures.
app.mount(
    "/ws",
    socketio.ASGIApp(get_sio(), socketio_path="socket.io"),
    name="realtime",
)


@app.exception_handler(ResourceNotFoundError)
def handle_not_found(_: Request, exc: ResourceNotFoundError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={"detail": str(exc)},
    )


@app.exception_handler(ConflictError)
def handle_conflict(_: Request, exc: ConflictError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={"detail": str(exc)},
    )


@app.exception_handler(InvalidStateError)
def handle_invalid_state(_: Request, exc: InvalidStateError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={"detail": str(exc)},
    )


@app.exception_handler(SQLAlchemyError)
def handle_database_error(_: Request, __: SQLAlchemyError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": "Database operation is temporarily unavailable"},
    )


@app.get("/")
def root() -> dict[str, str]:
    return {"message": "AI-Powered Emergency Triage API", "docs": "/docs"}
