"""FastAPI Application Entry Point for ResQNet."""
import logging
import time
import uuid
from collections.abc import Callable
from datetime import UTC, datetime

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.common.schemas import HealthResponse, ReadyResponse
from app.config import get_settings
from app.core.database import check_db_connection

settings = get_settings()

logging.basicConfig(
    level=logging.INFO,
    format='{"timestamp":"%(asctime)s","level":"%(levelname)s","message":"%(message)s"}',
)
logger = logging.getLogger("resqnet")

app = FastAPI(
    title="ResQNet API",
    description="Disaster Relief & Resource Coordination Platform for Bangladesh",
    version="0.1.0",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-CSRF-Token"],
)


@app.middleware("http")
async def request_logging_and_id_middleware(
    request: Request,
    call_next: Callable[[Request], Response],
) -> Response:
    """Attach unique request ID and measure execution latency."""
    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    request.state.request_id = request_id
    start_time = time.perf_counter()

    try:
        response = await call_next(request)
    except Exception as exc:
        duration_ms = (time.perf_counter() - start_time) * 1000.0
        logger.error(
            f'Request error: method={request.method} path={request.url.path} '
            f'request_id={request_id} duration_ms={duration_ms:.2f} error="{exc}"'
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"error": "An unexpected server error occurred.", "request_id": request_id},
            headers={"X-Request-ID": request_id},
        )

    duration_ms = (time.perf_counter() - start_time) * 1000.0
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"

    logger.info(
        f'Request handled: method={request.method} path={request.url.path} '
        f'status={response.status_code} request_id={request_id} duration_ms={duration_ms:.2f}'
    )
    return response


@app.get("/health", response_model=dict, tags=["Health"])
def liveness_check() -> dict[str, str]:
    """Basic liveness probe confirming the HTTP server is running."""
    return {"status": "ok"}


@app.get("/ready", response_model=ReadyResponse, tags=["Health"])
def readiness_check() -> ReadyResponse | JSONResponse:
    """Readiness probe checking database connectivity."""
    db_ok = check_db_connection()
    if not db_ok:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "unavailable", "database_connected": False},
        )
    return ReadyResponse(status="ready", database_connected=True)


@app.get("/api/health", response_model=HealthResponse, tags=["Health"])
def api_health() -> HealthResponse | JSONResponse:
    """Detailed health check returning database status, environment, and demo flag."""
    db_ok = check_db_connection()
    if not db_ok:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "degraded",
                "database": "disconnected",
                "app_env": settings.APP_ENV,
                "is_demo": settings.IS_DEMO,
                "timestamp": datetime.now(UTC).isoformat(),
            },
        )
    return HealthResponse(
        status="healthy",
        database="connected",
        app_env=settings.APP_ENV,
        is_demo=settings.IS_DEMO,
        timestamp=datetime.now(UTC),
    )
