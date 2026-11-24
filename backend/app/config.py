"""Application configuration using Pydantic Settings."""
from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """ResQNet application settings."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = Field(default="development", description="Environment: development, test, production")
    IS_DEMO: bool = Field(default=True, description="Flag indicating if demo data/banner is active")

    SECRET_KEY: str = Field(
        default="dev-resqnet-secret-key-change-in-production-min-32-chars",
        description="Key used for cryptographic signing",
    )
    PEPPER_SECRET: str = Field(
        default="dev-tracking-pin-pepper-key-min-32-chars",
        description="Server pepper used for HMAC hashing of tracking PINs",
    )

    DATABASE_URL: str = Field(
        default="postgresql+psycopg://postgres:postgres@localhost:5432/resqnet",
        description="Primary PostgreSQL connection string with psycopg 3 driver",
    )
    TEST_DATABASE_URL: str = Field(
        default="postgresql+psycopg://postgres:postgres@localhost:5432/resqnet_test",
        description="Test PostgreSQL connection string with psycopg 3 driver",
    )

    ALLOWED_ORIGINS: list[str] = Field(
        default=["http://localhost:5173", "http://127.0.0.1:5173"],
        description="Allowed CORS origins",
    )

    HOST: str = Field(default="0.0.0.0", description="Server host binding")
    PORT: int = Field(default=8000, description="Server port")

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def parse_allowed_origins(cls, v: object) -> list[str]:
        if isinstance(v, str):
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        if isinstance(v, list):
            return [str(origin).strip() for origin in v if str(origin).strip()]
        return ["http://localhost:5173", "http://127.0.0.1:5173"]

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
