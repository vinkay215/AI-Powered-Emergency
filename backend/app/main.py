"""Application factory with injectable database/model for isolated tests."""

from contextlib import asynccontextmanager
import asyncio
from pathlib import Path
from uuid import uuid4
from alembic.config import Config
from alembic.script import ScriptDirectory
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import SessionLocal, engine
from app.api.routes import router
from app.services.ai_service import esi_service
from app.services.seed import seed
from app.services.readiness import require_production_inventory
from app.services.realtime import realtime_hub
from app.core.request_context import request_id_context
from app.core.security import resolve_token, permissions_for
from app.services.email_management import send_one_queued_email


@asynccontextmanager
async def lifespan(application):
    # Schema changes are explicit: run Alembic before starting the server.
    with engine.connect() as connection:
        applied = set(connection.scalars(text("SELECT version_num FROM alembic_version")))
        config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        expected = set(ScriptDirectory.from_config(config).get_heads())
        if applied != expected:
            raise RuntimeError("DATABASE_MIGRATION_REQUIRED: run alembic upgrade head before startup")
    with SessionLocal.begin() as session:
        seed(session, settings.seed_demo, reference_beds=settings.environment != "production")
        if settings.environment == "production":
            require_production_inventory(session)
    with SessionLocal() as session:
        esi_service.ensure_selected(session)
    async def email_worker():
        while True:
            try:
                sent = await asyncio.to_thread(send_one_queued_email)
            except Exception:
                sent = False
            if not sent:
                await asyncio.sleep(2)

    worker = asyncio.create_task(email_worker())
    try:
        yield
    finally:
        worker.cancel()
        try:
            await worker
        except asyncio.CancelledError:
            pass


def create_app():
    application = FastAPI(
        title=settings.app_name,
        version="1.1.0",
        lifespan=lifespan,
        docs_url=None if settings.environment == "production" else "/docs",
        redoc_url=None if settings.environment == "production" else "/redoc",
        openapi_url=None if settings.environment == "production" else "/openapi.json",
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[x.strip() for x in settings.cors_origins.split(",")],
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Authorization", "Content-Type"],
    )
    application.include_router(router)

    @application.websocket("/api/v1/realtime")
    async def realtime(websocket: WebSocket):
        allowed_origins = {value.strip() for value in settings.cors_origins.split(",") if value.strip()}
        if websocket.headers.get("origin") not in allowed_origins:
            await websocket.close(code=1008, reason="ORIGIN_NOT_ALLOWED")
            return
        try:
            with Session(engine) as session:
                user, _ = resolve_token(websocket.cookies.get("triage_session"), session)
                if user.must_change_password or "read" not in permissions_for(user):
                    raise HTTPException(403, "PERMISSION_DENIED")
        except HTTPException:
            await websocket.close(code=1008, reason="AUTHENTICATION_REQUIRED")
            return
        await realtime_hub.connect(websocket)
        try:
            while True:
                message = await websocket.receive_text()
                if message == "ping":
                    await websocket.send_json({"type": "pong"})
        except WebSocketDisconnect:
            pass
        finally:
            await realtime_hub.disconnect(websocket)

    @application.middleware("http")
    async def response_safety(request: Request, call_next):
        # Generate locally; do not echo untrusted correlation strings or request data.
        request.state.request_id = str(uuid4())
        token = request_id_context.set(request.state.request_id)
        try:
            response = await call_next(request)
        finally:
            request_id_context.reset(token)
        response.headers["X-Request-ID"] = request.state.request_id
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @application.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exception: RequestValidationError):
        # Default validation errors echo inputs, potentially passwords or patient data.
        return JSONResponse(
            {"detail": [{"loc": e["loc"], "type": e["type"], "msg": e["msg"]} for e in exception.errors()]},
            status_code=422,
        )

    @application.exception_handler(IntegrityError)
    async def conflict(_: Request, __: IntegrityError):
        return JSONResponse({"detail": "DATA_CONFLICT"}, status_code=409)

    @application.get("/health")
    def health():
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
            with Session(engine) as session:
                esi_service.ensure_selected(session)
            db_status = "ok"
        except Exception:
            db_status = "unavailable"
        return JSONResponse(
            {
                "status": "ok"
                if db_status == "ok" and (not settings.ai_enabled or esi_service.model is not None)
                else "degraded",
                "database": db_status,
                "ai": esi_service.health(),
            },
            status_code=200 if db_status == "ok" else 503,
        )

    @application.get("/health/database")
    def database_health():
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except Exception:
            return JSONResponse({"status": "unavailable"}, status_code=503)
        return {"status": "ok", "dialect": engine.dialect.name}

    return application


app = create_app()
