"""AI-Powered Emergency Triage API."""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import SQLAlchemyError

from app.api import health, v1
from app.repositories import ConflictError, InvalidStateError, ResourceNotFoundError

app = FastAPI(
    title="AI-Powered Emergency Triage API",
    version="0.1.0",
    description="REST API for emergency patient triage and patient flow management.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, tags=["health"])
app.include_router(v1.router)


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
        details.append({
            "field": str(field),
            "message": err.get("msg", "Dữ liệu không hợp lệ")
        })
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=format_error_response("VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ", details),
    )


@app.exception_handler(ResourceNotFoundError)
def handle_not_found(_: Request, exc: ResourceNotFoundError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content=format_error_response("NOT_FOUND", str(exc)),
    )


@app.exception_handler(ConflictError)
def handle_conflict(_: Request, exc: ConflictError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content=format_error_response("CONFLICT", str(exc)),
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
