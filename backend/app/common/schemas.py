"""Common Pydantic v2 schemas."""
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    """Health endpoint response model."""

    model_config = ConfigDict(from_attributes=True)

    status: str
    database: str
    app_env: str
    is_demo: bool
    timestamp: datetime


class ReadyResponse(BaseModel):
    """Readiness probe response model."""

    model_config = ConfigDict(from_attributes=True)

    status: str
    database_connected: bool


class ErrorResponse(BaseModel):
    """Standard error response format."""

    model_config = ConfigDict(from_attributes=True)

    error: str
    detail: str | None = None
