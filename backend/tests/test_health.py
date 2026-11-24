"""Tests for health and readiness endpoints."""
from fastapi.testclient import TestClient


def test_liveness_probe(client: TestClient) -> None:
    """Verify /health returns HTTP 200 with status ok."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data == {"status": "ok"}


def test_request_id_and_security_headers(client: TestClient) -> None:
    """Verify response includes unique request ID and security headers."""
    response = client.get("/health")
    assert "X-Request-ID" in response.headers
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"


def test_custom_request_id_preserved(client: TestClient) -> None:
    """Verify custom X-Request-ID is echoed back in response headers."""
    custom_id = "test-req-id-12345"
    response = client.get("/health", headers={"X-Request-ID": custom_id})
    assert response.headers["X-Request-ID"] == custom_id


def test_api_health_endpoint_contract(client: TestClient) -> None:
    """Verify /api/health returns valid schema structure."""
    response = client.get("/api/health")
    # Response can be 200 (healthy) or 503 (if DB offline in unit test environment)
    assert response.status_code in (200, 503)
    data = response.json()
    assert "status" in data
    assert "database" in data
    assert "app_env" in data
    assert "is_demo" in data
    assert "timestamp" in data
