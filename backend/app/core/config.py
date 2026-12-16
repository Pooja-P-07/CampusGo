from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    APP_NAME: str = "CampusGo API"
    APP_VERSION: str = "1.0.0"

    MONGODB_URI: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "campusgo"
    DB_MODE: str = "auto"  # "auto", "true" (in-memory), "false" (require live MongoDB)

    JWT_SECRET_KEY: str = "dev-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720

    GPS_DEVICE_API_KEY: str = "campusgo-dev-gps-device-key"
    ADMIN_INIT_SECRET: str = "campusgo-dev-admin-init-secret"

    OSRM_BASE_URL: str = "https://router.project-osrm.org"
    ENABLE_OSRM_FALLBACK: bool = False

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    SEED_DEMO_DATA: bool = True
    AUTO_START_SIMULATION: bool = True
    SIMULATION_INTERVAL_SECONDS: float = 3.0

    # GPS freshness thresholds in seconds
    GPS_ACTIVE_THRESHOLD_SECONDS: int = 60
    GPS_STALE_THRESHOLD_SECONDS: int = 300

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
