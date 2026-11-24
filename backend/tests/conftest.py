"""Pytest fixtures for backend tests."""
import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient

# Set test environment
os.environ["APP_ENV"] = "test"
os.environ["IS_DEMO"] = "true"

from app.config import get_settings
from app.main import app


@pytest.fixture(scope="session")
def client() -> Generator[TestClient, None, None]:
    """TestClient instance for API tests."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def settings():
    """Application settings fixture."""
    return get_settings()
