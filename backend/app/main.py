"""Application factory with injectable database/model for isolated tests."""

from contextlib import asynccontextmanager
import asyncio
from pathlib import Path
from uuid import uuid4
from alembic.config import Config
from alembic.script import ScriptDirectory
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import SessionLocal, engine
from app.core.audit_errors import (
    build_error_payload,
    extract_entity_id,
    record_error_audit,
    sanitize_log_text,
)
from app.api.routes import router
from app.api.manager_records import manager_records_router
from app.api.manager_monitoring import manager_monitoring_router
from app.models.entities import AuthSession
from app.services.staff_monitoring import record_session_heartbeat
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
    application.include_router(manager_records_router)
    application.include_router(manager_monitoring_router)

    @application.websocket("/api/v1/realtime")
    async def realtime(websocket: WebSocket):
        allowed_origins = {value.strip() for value in settings.cors_origins.split(",") if value.strip()}
        if websocket.headers.get("origin") not in allowed_origins:
            await websocket.close(code=1008, reason="ORIGIN_NOT_ALLOWED")
            return
        try:
            with Session(engine) as session:
                user, auth_session = resolve_token(websocket.cookies.get("triage_session"), session)
                if user.must_change_password or "read" not in permissions_for(user):
                    raise HTTPException(403, "PERMISSION_DENIED")
                ws_user_id = user.id
                ws_session_id = auth_session.id
                record_session_heartbeat(session, session_id=ws_session_id, active=False)
                session.commit()
        except HTTPException:
            await websocket.close(code=1008, reason="AUTHENTICATION_REQUIRED")
            return
        await realtime_hub.connect(websocket)
        await realtime_hub.broadcast({"type": "staff.online", "resource": "staff_monitoring", "resource_id": ws_user_id})
        try:
            while True:
                message = await websocket.receive_text()
                if message == "ping":
                    await websocket.send_json({"type": "pong"})
                    continue
                try:
                    import json

                    parsed = json.loads(message)
                except Exception:
                    continue
                if isinstance(parsed, dict) and parsed.get("type") == "heartbeat":
                    active_flag = bool(parsed.get("active", False))
                    event_type = None
                    with Session(engine) as session:
                        _, event_type = record_session_heartbeat(
                            session, session_id=ws_session_id, active=active_flag
                        )
                        session.commit()
                    await websocket.send_json({"type": "pong"})
                    if event_type:
                        await realtime_hub.broadcast(
                            {"type": event_type, "resource": "staff_monitoring", "resource_id": ws_user_id}
                        )
        except WebSocketDisconnect:
            pass
        finally:
            await realtime_hub.disconnect(websocket)
            try:
                from app.core.database import utcnow as _utcnow

                with Session(engine) as session:
                    sess_row = session.get(AuthSession, ws_session_id)
                    if sess_row is not None and sess_row.revoked_at is None:
                        sess_row.disconnected_at = _utcnow()
                        session.commit()
                await realtime_hub.broadcast(
                    {"type": "staff.offline", "resource": "staff_monitoring", "resource_id": ws_user_id}
                )
            except Exception:
                pass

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
        audit_user_id = getattr(request.state, "audit_user_id", None)
        if (
            response.status_code >= 400
            and audit_user_id
            and not request.url.path.startswith("/api/v1/auth")
            and not request.url.path.startswith("/api/v1/audit-events/client-errors")
        ):
            error_info = getattr(request.state, "audit_error", None) or {}
            payload = build_error_payload(
                method=request.method,
                path=request.url.path,
                status_code=response.status_code,
                error_code=error_info.get("error_code", f"HTTP_{response.status_code}"),
                technical_detail=error_info.get("technical_detail"),
                source="backend",
            )
            record_error_audit(
                engine,
                user_id=audit_user_id,
                action="API_ERROR",
                entity_id=extract_entity_id(request.url.path, audit_user_id),
                payload=payload,
                correlation_id=request.state.request_id,
            )
        return response

    @application.exception_handler(HTTPException)
    async def tracked_http_exception(request: Request, exception: HTTPException):
        code = exception.detail if isinstance(exception.detail, str) else f"HTTP_{exception.status_code}"
        request.state.audit_error = {
            "error_code": code,
            "technical_detail": None if isinstance(exception.detail, str) else sanitize_log_text(str(exception.detail)),
        }
        return await http_exception_handler(request, exception)

    @application.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exception: RequestValidationError):
        # Default validation errors echo inputs, potentially passwords or patient data.
        safe_errors = [{"loc": e["loc"], "type": e["type"], "msg": e["msg"]} for e in exception.errors()]
        summary = ", ".join(
            f"{'.'.join(str(part) for part in item['loc'])} ({item['type']})"
            for item in safe_errors[:5]
        )
        request.state.audit_error = {
            "error_code": "VALIDATION_ERROR",
            "technical_detail": sanitize_log_text(summary),
        }
        return JSONResponse({"detail": safe_errors}, status_code=422)

    @application.exception_handler(IntegrityError)
    async def conflict(request: Request, _: IntegrityError):
        request.state.audit_error = {
            "error_code": "DATA_CONFLICT",
            "technical_detail": "Database unique or foreign key constraint conflict",
        }
        return JSONResponse({"detail": "DATA_CONFLICT"}, status_code=409)

    @application.exception_handler(Exception)
    async def unhandled_error(request: Request, exception: Exception):
        request.state.audit_error = {
            "error_code": "INTERNAL_SERVER_ERROR",
            "technical_detail": sanitize_log_text(f"{type(exception).__name__}: {exception}"),
        }
        return JSONResponse({"detail": "INTERNAL_SERVER_ERROR"}, status_code=500)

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
