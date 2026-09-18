"""AI-Powered Emergency Triage API."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import health
from app.api.v1 import api_router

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
app.include_router(api_router)


@app.get("/")
def root() -> dict[str, str]:
    return {"message": "AI-Powered Emergency Triage API", "docs": "/docs"}
