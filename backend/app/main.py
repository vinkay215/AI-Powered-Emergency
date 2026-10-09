"""AI-Powered Emergency Triage API."""

import asyncio
from contextlib import asynccontextmanager

import socketio
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from sqlalchemy.exc import SQLAlchemyError

from app.api import health, v1
from app.core.config import settings
from app.realtime.manager import capture_event_loop, get_sio
from app.repositories import (
    ConflictError, 
    InvalidStateError, 
    ResourceNotFoundError,
    PredictionPreconditionError,
    NlpProcessingError,
    AiServiceError,
    AiTimeoutError,
)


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


HTTP_ERROR_CODE_MAP = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
    422: "VALIDATION_ERROR",
    500: "INTERNAL_SERVER_ERROR",
    503: "SERVICE_UNAVAILABLE",
}


def format_error_response(code: str, message: str, details: list = None) -> dict:
    return {
        "success": False,
        "detail": message,
        "error": {
            "code": code,
            "message": message,
            "details": details or [],
        },
    }


@app.exception_handler(StarletteHTTPException)
def handle_http_exception(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = HTTP_ERROR_CODE_MAP.get(exc.status_code, f"HTTP_{exc.status_code}")
    message = str(exc.detail) if exc.detail else "Yêu cầu không thể thực hiện"
    return JSONResponse(
        status_code=exc.status_code,
        content=format_error_response(code, message),
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    details = []
    for err in exc.errors():
        field = err["loc"][-1] if err["loc"] else "unknown"
        msg = err.get("msg", "Dữ liệu không hợp lệ")
        
        # Dịch các lỗi phổ biến của Pydantic sang tiếng Việt
        err_type = err.get("type", "")
        if err_type == "greater_than_equal":
            ge = err.get("ctx", {}).get("ge")
            msg = f"Giá trị phải lớn hơn hoặc bằng {ge}"
        elif err_type == "less_than_equal":
            le = err.get("ctx", {}).get("le")
            msg = f"Giá trị phải nhỏ hơn hoặc bằng {le}"
        elif err_type == "missing":
            msg = "Trường dữ liệu này là bắt buộc"
        elif err_type == "string_too_short":
            min_len = err.get("ctx", {}).get("min_length")
            msg = f"Chuỗi quá ngắn, yêu cầu ít nhất {min_len} ký tự"
        elif err_type == "string_too_long":
            max_len = err.get("ctx", {}).get("max_length")
            msg = f"Chuỗi quá dài, tối đa {max_len} ký tự"
        elif "Value error, " in msg:
            msg = msg.replace("Value error, ", "")

        details.append({
            "field": str(field),
            "message": msg
        })
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=format_error_response("VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ", details),
    )


def format_error_response(code: str, message: str, details: list = None) -> dict:
    return {
        "success": False,
        "error": {
            "code": code,
            "message": message,
            "details": details or [],
        },
    }


@app.exception_handler(RequestValidationError)
def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    details = []
    for err in exc.errors():
        field = err["loc"][-1] if err["loc"] else "unknown"
        msg = err.get("msg", "Dữ liệu không hợp lệ")
        
        # Dịch các lỗi phổ biến của Pydantic sang tiếng Việt
        err_type = err.get("type", "")
        if err_type == "greater_than_equal":
            ge = err.get("ctx", {}).get("ge")
            msg = f"Giá trị phải lớn hơn hoặc bằng {ge}"
        elif err_type == "less_than_equal":
            le = err.get("ctx", {}).get("le")
            msg = f"Giá trị phải nhỏ hơn hoặc bằng {le}"
        elif err_type == "missing":
            msg = "Trường dữ liệu này là bắt buộc"
        elif err_type == "string_too_short":
            min_len = err.get("ctx", {}).get("min_length")
            msg = f"Chuỗi quá ngắn, yêu cầu ít nhất {min_len} ký tự"
        elif err_type == "string_too_long":
            max_len = err.get("ctx", {}).get("max_length")
            msg = f"Chuỗi quá dài, tối đa {max_len} ký tự"
        elif "Value error, " in msg:
            msg = msg.replace("Value error, ", "")

        details.append({
            "field": str(field),
            "message": msg
        })
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=format_error_response("VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ", details),
    )


@app.exception_handler(ResourceNotFoundError)
def handle_not_found(_: Request, exc: ResourceNotFoundError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content=format_error_response(getattr(exc, "code", "NOT_FOUND"), str(exc)),
    )


@app.exception_handler(ConflictError)
def handle_conflict(_: Request, exc: ConflictError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content=format_error_response(getattr(exc, "code", "CONFLICT"), str(exc)),
    )


@app.exception_handler(PredictionPreconditionError)
def handle_prediction_precondition(_: Request, exc: PredictionPreconditionError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=format_error_response(exc.code, str(exc)),
    )


@app.exception_handler(NlpProcessingError)
def handle_nlp_processing(_: Request, exc: NlpProcessingError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=format_error_response(exc.code, str(exc)),
    )


@app.exception_handler(AiServiceError)
def handle_ai_service(_: Request, exc: AiServiceError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content=format_error_response(exc.code, str(exc)),
    )


@app.exception_handler(AiTimeoutError)
def handle_ai_timeout(_: Request, exc: AiTimeoutError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
        content=format_error_response(exc.code, str(exc)),
    )


@app.exception_handler(InvalidStateError)
def handle_invalid_state(_: Request, exc: InvalidStateError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content=format_error_response("INVALID_DATA", str(exc)),
    )


@app.exception_handler(SQLAlchemyError)
def handle_database_error(_: Request, __: SQLAlchemyError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=format_error_response(
            "DATABASE_ERROR", "Không thể lưu dữ liệu bệnh nhân vào cơ sở dữ liệu"
        ),
    )


@app.exception_handler(Exception)
def handle_unexpected_error(_: Request, __: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=format_error_response("INTERNAL_SERVER_ERROR", "Đã xảy ra lỗi hệ thống"),
    )


@app.get("/")
def root() -> dict[str, str]:
    return {"message": "AI-Powered Emergency Triage API", "docs": "/docs"}
